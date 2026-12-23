import { expect, test } from "@playwright/test";
import { md5Of, searchResult } from "./fixtures/searchResult.js";
import { mockApi } from "./support/mockApi.js";
import {
  filterOption,
  filterPanel,
  modelLinks,
  openFilter,
  announcement,
  resultCards,
  resultCount,
  searchFor,
} from "./support/ui.js";

const longIssuer = "https://models.geo.tg.ch/1_Grundlagen_und_Planung/A_Basiskarten_Bodenbedeckung_Bilddaten/";
const furtherInformation = "https://www.interlis.ch/wasser";

/** The search result with more details for Wasser than the fixture has: tags, a title, a long issuer and a link. */
function resultWithDetails() {
  const [wasser, ...otherModels] = searchResult.models;
  const detailedWasser = {
    ...wasser,
    tags: ["166-TG", "", "Gewässer"],
    title: "Wasserversorgung und Gewässer",
    issuer: longIssuer,
    furtherInformation,
  };
  return { ...searchResult, models: [detailedWasser, ...otherModels] };
}

/** The card of the model with the given name. */
const card = (page, name) =>
  resultCards(page).filter({ has: page.getByRole("heading", { level: 2, name, exact: true }) });

/** Answers the links to model files and further information that open in a new tab. */
const stubExternalPages = (page) =>
  page.context().route(/^https:\/\/(models|www)\.interlis\.ch\//, (route) => route.fulfill({ body: "" }));

test("shows a card per model with its tags, title, facts and links", async ({ page }) => {
  await mockApi(page, { search: () => ({ json: resultWithDetails() }) });
  await page.goto("/?query=Wasser");

  await expect(resultCards(page)).toHaveCount(10);
  const wasser = card(page, "Wasser");
  await expect(wasser.getByRole("link", { name: "Wasser", exact: true })).toHaveAttribute(
    "href",
    `/detail/${md5Of(1)}/Wasser?query=Wasser`,
  );
  await expect(wasser).toContainText("166-TG");
  await expect(wasser).toContainText("Gewässer");
  await expect(wasser).toContainText("INTERLIS 2.4");
  await expect(wasser).toContainText("Wasserversorgung und Gewässer");
  await expect(wasser.getByRole("term")).toHaveText([
    "Modellablage",
    "Aktuelle Version",
    "Herausgeber",
    "Zuletzt aktualisiert",
  ]);
  await expect(wasser.getByRole("definition")).toHaveText([
    "INTERLIS Modellablage · models.interlis.ch",
    "2019-05-01",
    longIssuer,
    "01.05.2019",
  ]);
  await expect(wasser.getByRole("link", { name: "Wasser.ili" })).toHaveAttribute(
    "href",
    "https://models.interlis.ch/Wasser.ili",
  );
  await expect(wasser.getByRole("link", { name: "Mehr Informationen" })).toHaveAttribute("href", furtherInformation);
  // Abwasser_V2 has no issuer and no further information.
  await expect(card(page, "Abwasser_V2").getByRole("definition").nth(2)).toHaveText("-");
  await expect(card(page, "Abwasser_V2").getByRole("link", { name: "Mehr Informationen" })).toHaveCount(0);
});

test.describe("in a browser with an unsupported language", () => {
  test.use({ locale: "en-US" });

  test("writes dates as the UI language does in Switzerland, not as the browser does", async ({ page }) => {
    await mockApi(page);
    await page.goto("/?query=Wasser");

    await expect(card(page, "Wasser").getByRole("definition").nth(3)).toHaveText("01.05.2019");
  });
});

test("opens the detail page from anywhere on a card", async ({ page }) => {
  await mockApi(page);
  await page.goto("/?query=Wasser");

  // The middle of the card shows the facts, not the model name.
  await card(page, "Wasser").click();

  await expect(page).toHaveURL(new RegExp(`/detail/${md5Of(1)}/Wasser\\?query=Wasser$`));
  await expect(page.getByRole("heading", { name: "Wasser", exact: true })).toBeVisible();
});

test("opens the detail page in a new tab on a Ctrl-click or a middle-click on a card", async ({ page, context }) => {
  await mockApi(page);
  await page.goto("/?query=Wasser");
  await expect(resultCount(page)).toBeVisible();

  for (const newTabClick of [{ modifiers: ["ControlOrMeta"] }, { button: "middle" }]) {
    const newTab = context.waitForEvent("page");
    await card(page, "Wasser").click(newTabClick);
    const tab = await newTab;
    await expect(tab).toHaveURL(new RegExp(`/detail/${md5Of(1)}/Wasser\\?query=Wasser$`));
    await tab.close();

    await expect(page).toHaveURL(/\/\?query=Wasser$/);
  }
});

test("opens the file and the further information on their own, not the detail page", async ({ page }) => {
  await mockApi(page, { search: () => ({ json: resultWithDetails() }) });
  await stubExternalPages(page);
  await page.goto("/?query=Wasser");
  const wasser = card(page, "Wasser");

  for (const [name, url] of [
    ["Wasser.ili", "https://models.interlis.ch/Wasser.ili"],
    ["Mehr Informationen", furtherInformation],
  ]) {
    const newTab = page.waitForEvent("popup");
    await wasser.getByRole("link", { name }).click();
    const tab = await newTab;
    await expect(tab).toHaveURL(url);
    await tab.close();

    await expect(page).toHaveURL(/\/\?query=Wasser$/);
  }
});

test("marks the models found through a referenced model, with a tooltip", async ({ page }) => {
  await mockApi(page);
  await page.goto("/?query=Wasser&page=2");
  const markName = "Suchbegriff wurde in einem referenzierten Modell gefunden";

  await expect(modelLinks(page)).toHaveText(["SO_Naturgefahren_V1", "Hydrologie_V1"]);
  await expect(page.getByRole("img", { name: markName })).toHaveCount(2);

  await card(page, "Hydrologie_V1").getByRole("img", { name: markName }).hover();
  await expect(page.getByRole("tooltip")).toHaveText(markName);
});

test("explains the referenced-model mark to keyboard users too", async ({ page }) => {
  await mockApi(page);
  await page.goto("/?query=Wasser&page=2");
  const hydrologie = card(page, "Hydrologie_V1");
  await hydrologie.getByRole("link", { name: "Hydrologie_V1", exact: true }).focus();

  await page.keyboard.press("Tab");

  await expect(
    hydrologie.getByRole("img", { name: "Suchbegriff wurde in einem referenzierten Modell gefunden" }),
  ).toBeFocused();
  await expect(page.getByRole("tooltip")).toHaveText("Suchbegriff wurde in einem referenzierten Modell gefunden");
});

test("shows long values and file paths whole, on more lines", async ({ page }) => {
  const longFile =
    "1_Grundlagen_und_Planung/A_Basiskarten_Bodenbedeckung_Bilddaten/replaced/TG_VMTG_Bodenbedeckung_gd_V1_0_0.ili";
  const result = resultWithDetails();
  result.models[0] = { ...result.models[0], file: longFile };
  await mockApi(page, { search: () => ({ json: result }) });
  await page.setViewportSize({ width: 800, height: 900 });
  await page.goto("/?query=Wasser");
  const wasser = card(page, "Wasser");

  for (const [value, text] of [
    [wasser.getByRole("definition").nth(2), longIssuer],
    [wasser.getByRole("link", { name: longFile }), longFile],
  ]) {
    await expect(value).toHaveText(text);
    // Nothing cut off: the whole text fits the element's width on two or more lines of 16 or 20 px.
    const { clientWidth, scrollWidth, height } = await value.evaluate((element) => ({
      clientWidth: element.clientWidth,
      scrollWidth: element.scrollWidth,
      height: element.getBoundingClientRect().height,
    }));
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
    expect(height).toBeGreaterThan(20);
  }
});

test("shows a spinner while the search loads and tells screen readers", async ({ page }) => {
  let releaseResponse;
  const responseHeld = new Promise((resolve) => (releaseResponse = resolve));
  await mockApi(page, {
    search: async () => {
      await responseHeld;
      return { json: searchResult };
    },
  });
  await page.goto("/");

  await searchFor(page, "Wasser");

  await expect(announcement(page)).toHaveText("Suche läuft …");
  await expect(page.getByRole("progressbar", { name: "Suche läuft …" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Tabelle" })).toHaveCount(0);
  await expect(page.getByRole("listitem")).toHaveCount(0);

  releaseResponse();

  await expect(resultCards(page)).toHaveCount(10);
  await expect(page.getByRole("progressbar")).toHaveCount(0);
  await expect(announcement(page)).toHaveText("12 Modelle gefunden");
});

test("keeps the status region on the page before the first search, so its first announcement is heard", async ({
  page,
}) => {
  await mockApi(page);
  await page.goto("/");
  const region = await announcement(page).elementHandle();
  await expect(announcement(page)).toHaveText("");

  await searchFor(page, "Wasser");

  await expect(announcement(page)).toHaveText("12 Modelle gefunden");
  // The same element, not a new one that would appear together with its text.
  expect(await region.evaluate((element) => element.isConnected)).toBe(true);
  await openFilter(page);
  await filterOption(page, "INTERLIS 2.4").check();
  await expect(announcement(page)).toHaveText("7 Modelle gefunden");
});

test("says when the filters hide every model found", async ({ page }) => {
  await mockApi(page);
  // A selected schema language that none of the models has, as a new search keeps it.
  await page.goto("/?query=Wasser&schemaLanguage=ili2_2");

  const hint = "Die Suche findet 12 Modelle, die aktiven Filter blenden alle aus.";
  await expect(resultCount(page)).toHaveText("0 Modelle gefunden");
  await expect(page.getByText(hint, { exact: true })).toBeVisible();
  await expect(announcement(page)).toHaveText(`0 Modelle gefunden. ${hint}`);
  await expect(resultCards(page)).toHaveCount(0);
});

test("switches between list and table with the segmented control", async ({ page }) => {
  await mockApi(page);
  await page.goto("/?query=Wasser");
  const list = page.getByRole("button", { name: "Liste" });
  const table = page.getByRole("button", { name: "Tabelle" });
  await expect(list).toHaveAttribute("aria-pressed", "true");

  await table.click();
  await expect(table).toHaveAttribute("aria-pressed", "true");
  await expect(page).toHaveURL(/view=table/);
  // The view shown stays chosen when it is clicked again.
  await table.click();
  await expect(table).toHaveAttribute("aria-pressed", "true");

  await list.click();
  await expect(list).toHaveAttribute("aria-pressed", "true");
  await expect(resultCards(page)).toHaveCount(10);
});

for (const width of [375, 320]) {
  test(`fits a ${width} px wide phone without scrolling sideways`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await mockApi(page, { search: () => ({ json: resultWithDetails() }) });
    await page.goto("/?query=Wasser");
    await expect(resultCards(page)).toHaveCount(10);
    // The main landmark spans the window without the room kept for the scrollbar, which the test browser hides.
    const overflow = () =>
      page.evaluate(
        () => document.documentElement.scrollWidth - document.querySelector("main").getBoundingClientRect().width,
      );

    expect(await overflow()).toBe(0);
    await openFilter(page);
    await expect(filterPanel(page)).toBeVisible();
    expect(await overflow()).toBe(0);
  });
}

for (const width of [900, 1024, 1199, 1200, 1300]) {
  test(`keeps the facts of a card readable in a ${width} px wide window, with the filter open and folded`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await mockApi(page, { search: () => ({ json: resultWithDetails() }) });
    await page.goto("/?query=Wasser");
    const facts = card(page, "Wasser").getByRole("term").locator("..");
    await expect(facts).toHaveCount(4);
    const expectReadableFacts = async () => {
      const boxes = await facts.evaluateAll((elements) =>
        elements.map((element) => ({
          label: element.querySelector("dt").textContent,
          width: element.clientWidth,
          overflow: element.scrollWidth - element.clientWidth,
        })),
      );
      for (const { label, width: factWidth, overflow } of boxes) {
        expect(factWidth, `width of ${label}`).toBeGreaterThanOrEqual(120);
        expect(overflow, `overflow of ${label}`).toBe(0);
      }
    };

    await expect(filterPanel(page)).toBeVisible();
    await expectReadableFacts();

    await filterPanel(page).getByRole("button", { name: "Filter ausblenden" }).click();
    await expect(filterPanel(page)).toHaveCount(0);
    await expectReadableFacts();
  });
}

test("shows the facts of a card in one row where the card is wide enough", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 900 });
  await mockApi(page);
  await page.goto("/?query=Wasser");
  const rowCount = () =>
    card(page, "Wasser")
      .getByRole("term")
      .evaluateAll((terms) => new Set(terms.map((term) => term.getBoundingClientRect().top)).size);

  await expect(filterPanel(page)).toBeVisible();
  await expect.poll(rowCount).toBe(2);

  await filterPanel(page).getByRole("button", { name: "Filter ausblenden" }).click();
  await expect.poll(rowCount).toBe(1);

  await page.setViewportSize({ width: 1300, height: 900 });
  await openFilter(page);
  await expect.poll(rowCount).toBe(1);
});

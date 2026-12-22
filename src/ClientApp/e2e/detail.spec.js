import { expect, test } from "@playwright/test";
import { findModelDetails, wasserFileContent } from "./fixtures/modelDetails.js";
import { md5Of, searchResult } from "./fixtures/searchResult.js";
import { mockApi } from "./support/mockApi.js";
import { modelLinks, openFilter, resultCount } from "./support/ui.js";

const wasser = `/detail/${md5Of(1)}/Wasser`;
const wasserLeitungen = `/detail/${md5Of(2)}/Wasser_Leitungen_V1`;
const abwasser = `/detail/${md5Of(3)}/Abwasser_V2`;

/** The value of a fact in the model's facts: the definition after the term `label`. */
const fact = (page, label) =>
  page
    .getByRole("term")
    .filter({ hasText: new RegExp(`^${label}$`) })
    .locator("xpath=following-sibling::dd[1]");

/** The scroller that holds the model file. */
const preview = (page) => page.getByRole("region", { name: "Modellvorschau" });

const copyButton = (page) => page.getByRole("button", { name: "In die Zwischenablage kopieren" });

const backToSearch = (page) => page.getByRole("link", { name: "Zurück zur Suche", exact: true });

/** Answers the model request for Wasser with the given changes to its details. */
const wasserWith = (changes) => ({ model: () => ({ json: { ...findModelDetails(md5Of(1), "Wasser"), ...changes } }) });

/** A model file of `count` lines, line n reading "line n". */
const fileOfLines = (count) => Array.from({ length: count }, (_, index) => `line ${index + 1}`).join("\n");

test("opens a model from the result list and shows its details, file and catalogue files", async ({ page }) => {
  const requests = await mockApi(page);
  await page.goto("/?query=Wasser");

  await page.getByRole("link", { name: "Wasser", exact: true }).click();

  // The detail page carries the search it was opened from, as its way back.
  await expect(page).toHaveURL(new RegExp(`${wasser}\\?query=Wasser$`));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Wasser");
  await expect(fact(page, "Titel")).toHaveText("Wasserversorgung");
  await expect(fact(page, "Modellablage")).toHaveText("INTERLIS Modellablage models.interlis.ch", {
    useInnerText: true,
  });
  await expect(fact(page, "Aktuelle Version")).toHaveText("2019-05-01");
  await expect(fact(page, "Herausgeber")).toHaveText("https://www.interlis.ch/models");
  await expect(fact(page, "Zuletzt aktualisiert")).toHaveText("01.05.2019");
  await expect(fact(page, "Datei").getByRole("link")).toHaveAttribute("href", "https://models.interlis.ch/Wasser.ili");
  await expect(fact(page, "Referenzierte Modelle").getByRole("button")).toHaveText(["Units"]);
  await expect(preview(page).locator("pre")).toHaveJSProperty("textContent", wasserFileContent);
  // Sorted by folder depth, then alphabetically.
  await expect(fact(page, "Zugehörige Katalogdateien").getByRole("link")).toHaveText([
    "https://models.interlis.ch/zustaende.xml",
    "https://models.interlis.ch/kataloge/arten.xml",
    "https://models.interlis.ch/kataloge/codes.xml",
    "https://models.interlis.ch/kataloge/wasser/typen.xml",
  ]);
  expect(requests.model.at(-1)).toEqual({ md5: md5Of(1), name: "Wasser" });
});

test("names the model in the page's only first level heading, with its tags and schema language beside it", async ({
  page,
}) => {
  await mockApi(page);

  await page.goto(wasser);

  const heading = page.getByRole("heading", { level: 1 });
  await expect(heading).toHaveText("Wasser");
  // The empty tag is left out.
  await expect(heading.locator("xpath=..").locator(".MuiChip-root")).toHaveText([
    "Wasser",
    "Leitungen",
    "INTERLIS 2.4",
  ]);
});

test("opens the technical contact and further information of a model in a new tab", async ({ page }) => {
  await mockApi(page);

  await page.goto(wasser);

  for (const [name, href] of [
    ["Technischer Kontakt", "mailto:info@interlis.ch"],
    ["Mehr Informationen", "https://www.interlis.ch/wasser"],
  ]) {
    const link = page.getByRole("link", { name, exact: true });
    await expect(link).toHaveAttribute("href", href);
    await expect(link).toHaveAttribute("target", "_blank");
  }
});

test("shows a dash for what a model does not state and no links it does not have", async ({ page }) => {
  await mockApi(page);

  await page.goto(abwasser);

  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Abwasser_V2");
  for (const label of ["Titel", "Herausgeber", "Referenzierte Modelle", "Zugehörige Katalogdateien"]) {
    await expect(fact(page, label)).toHaveText("-");
  }
  await expect(page.getByRole("link", { name: "Technischer Kontakt" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Mehr Informationen" })).toHaveCount(0);
});

test("says when a model has no file preview", async ({ page }) => {
  await mockApi(page);

  await page.goto(abwasser);

  await expect(page.getByText("Keine Modellvorschau verfügbar")).toBeVisible();
  await expect(preview(page)).toHaveCount(0);
  await expect(copyButton(page)).toHaveCount(0);
});

test("says when the model URL is unknown", async ({ page }) => {
  await mockApi(page);

  await page.goto("/detail/ffffffffffffffffffffffffffffffff/Unbekannt");

  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ungültige Modell-URL");
});

test("shows a spinner while the model loads", async ({ page }) => {
  let answer;
  await mockApi(page, { model: () => new Promise((resolve) => (answer = resolve)) });

  await page.goto(wasser);

  await expect(page.getByRole("progressbar", { name: "Modell wird geladen …" })).toBeVisible();
  await expect.poll(() => typeof answer).toBe("function");
  answer({ json: findModelDetails(md5Of(1), "Wasser") });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Wasser");
  await expect(page.getByRole("progressbar")).toHaveCount(0);
});

test.describe("with access to the clipboard", () => {
  test.use({ permissions: ["clipboard-read", "clipboard-write"] });

  /** The text on the clipboard, with the line breaks Windows turns into CR LF read back as LF. */
  const clipboardText = async (page) =>
    (await page.evaluate(() => navigator.clipboard.readText())).replaceAll("\r\n", "\n");

  test("copies the whole model file and says so", async ({ page }) => {
    await mockApi(page);
    await page.goto(wasser);

    await copyButton(page).click();

    await expect(page.getByRole("status")).toHaveText("Kopiert");
    expect(await clipboardText(page)).toBe(wasserFileContent);
  });

  test("leaves the line numbers out of copied code", async ({ page }) => {
    await mockApi(page);
    await page.goto(wasser);
    await expect(preview(page)).toContainText("1");

    await preview(page).evaluate((code) => getSelection().selectAllChildren(code));
    await page.keyboard.press("ControlOrMeta+C");

    // A selection leaves out the line break at the end of the file.
    expect(await clipboardText(page)).toBe(wasserFileContent.trimEnd());
  });
});

test("says when the clipboard refuses the model file", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.clipboard.writeText = () => Promise.reject(new DOMException("Denied", "NotAllowedError"));
  });
  await mockApi(page);
  await page.goto(wasser);

  await copyButton(page).click();

  await expect(page.getByRole("status")).toHaveText("Kopieren fehlgeschlagen");
});

test("numbers the lines of the model file", async ({ page }) => {
  await mockApi(page, wasserWith({ fileContent: { content: "INTERLIS 2.4;\r\n\r\nMODEL Wasser\r\n" } }));

  await page.goto(wasser);

  // Screen readers read the code alone; a line break at the end starts no line of its own.
  await expect(preview(page)).toHaveAccessibleName("Modellvorschau");
  await expect(preview(page).locator("[data-line-numbers]")).toHaveText("1\n2\n3", { useInnerText: true });
  await expect(preview(page).locator("[data-line-numbers]")).toHaveAttribute("aria-hidden", "true");
});

test("colors the INTERLIS syntax of the model file as the VS Code extension does", async ({ page }) => {
  const content = [
    "INTERLIS 2.4;",
    "!! MODEL in a comment",
    "MODEL Gebaeude (de)",
    '  AT "https://example.ch/MODEL" VERSION "2024 \\"neu\\"" =',
    "  CLASS Haus =",
    "    Name : MANDATORY TEXT*50;",
    "    Text : BOOLEAN;",
    "    Stockwerke : 0 .. 99;",
    "    MODELS : NUMERIC;",
    "  END Haus;",
    "  ASSOCIATION Besitz =",
    "    Haus -- {0..*} Haus;",
    "  END Besitz;",
    "END Gebaeude.",
    "/* not closed",
  ].join("\n");
  await mockApi(page, wasserWith({ fileContent: { content } }));

  await page.goto(wasser);

  const tokens = (kind) => preview(page).locator(`[data-token=${kind}]`);
  // Keywords and data types count as whole words in capitals only; inside strings and comments nothing else counts.
  await expect(tokens("keyword")).toHaveText([
    "INTERLIS",
    "MODEL",
    "AT",
    "VERSION",
    "CLASS",
    "MANDATORY",
    "END",
    "ASSOCIATION",
    "END",
    "END",
  ]);
  await expect(tokens("type")).toHaveText(["TEXT", "BOOLEAN", "NUMERIC"]);
  await expect(tokens("string")).toHaveText(['"https://example.ch/MODEL"', '"2024 \\"neu\\""']);
  await expect(tokens("number")).toHaveText(["2.4", "50", "0", "99", "0", "*"]);
  await expect(tokens("comment")).toHaveText(["!! MODEL in a comment", "/* not closed"]);
  // Each kind in a color of its own, none in the color of the uncolored code; keywords bold, comments italic.
  const kinds = ["keyword", "type", "string", "number", "comment"];
  const colors = await Promise.all(
    kinds.map((kind) =>
      tokens(kind)
        .first()
        .evaluate((token) => getComputedStyle(token).color),
    ),
  );
  const codeColor = await preview(page)
    .locator("code")
    .evaluate((code) => getComputedStyle(code).color);
  expect(new Set([...colors, codeColor]).size).toBe(kinds.length + 1);
  await expect(tokens("keyword").first()).toHaveCSS("font-weight", "600");
  await expect(tokens("comment").first()).toHaveCSS("font-style", "italic");
  // The colors change nothing in the text that screen readers read and a selection copies.
  await expect(preview(page).locator("pre")).toHaveJSProperty("textContent", content);
});

test("scrolls a long model file in its own scroller, which keyboard users reach with Tab", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await mockApi(page, wasserWith({ fileContent: { content: fileOfLines(200) } }));
  await page.goto(wasser);
  await copyButton(page).focus();

  await page.keyboard.press("Tab");

  await expect(preview(page)).toBeFocused();
  // As high as the window allows: 720 minus the header row with its line, the card's two lines and 24 px above and
  // below.
  expect((await preview(page).boundingBox()).height).toBe(720 - 57 - 2 - 48);
  await page.keyboard.press("End");
  // Scrolled to the last line, while the page stays where it is.
  await expect
    .poll(() => preview(page).evaluate((code) => code.scrollHeight - code.clientHeight - code.scrollTop))
    .toBeLessThanOrEqual(1);
  expect(await preview(page).evaluate((code) => code.scrollTop)).toBeGreaterThan(0);
});

test("keeps the code scroller at least 240 px high in a short window", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 300 });
  await mockApi(page, wasserWith({ fileContent: { content: fileOfLines(200) } }));

  await page.goto(wasser);

  expect((await preview(page).boundingBox()).height).toBe(240);
});

for (const width of [375, 320]) {
  test(`fits a model with long values on a ${width} px wide phone without scrolling sideways`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    const longPath = "Grundlagen_und_Planung/Basiskarten_Bodenbedeckung_Bilddaten/replaced";
    await mockApi(
      page,
      wasserWith({
        name: "TG_VMTG_Bodenbedeckung_gd_V1_0_0",
        issuer: `https://models.geo.tg.ch/${longPath}/`,
        file: `${longPath}/TG_VMTG_Bodenbedeckung_gd_V1_0_0.ili`,
        dependsOnModel: ["DMAVTYM_Topologie_V1_0_mit_einem_sehr_langen_Namen"],
        catalogueFiles: [`https://models.geo.tg.ch/${longPath}/Bodenbedeckung_Kataloge_V1_0_0.xml`],
        fileContent: { content: `MODEL TG_VMTG_Bodenbedeckung_gd_V1_0_0 AT "https://models.geo.tg.ch/${longPath}/" =` },
      }),
    );

    await page.goto(wasser);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.querySelector("main").getBoundingClientRect().width,
    );
    expect(overflow).toBe(0);
    // The long line of code scrolls inside the preview instead.
    expect(await preview(page).evaluate((code) => code.scrollWidth > code.clientWidth)).toBe(true);
  });
}

test("goes back to the search with its query and results", async ({ page }) => {
  await mockApi(page);
  await page.goto("/?query=Wasser");
  await page.getByRole("link", { name: "Wasser", exact: true }).click();

  await backToSearch(page).click();

  await expect(page).toHaveURL(/\/\?query=Wasser$/);
  await expect(resultCount(page)).toHaveText("12 Modelle gefunden");
});

test("goes back to the search without loading its results again", async ({ page }) => {
  const requests = await mockApi(page);
  await page.goto("/?query=Wasser");
  await page.getByRole("link", { name: "Wasser", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Wasser", exact: true })).toBeVisible();

  await backToSearch(page).click();

  await expect(resultCount(page)).toHaveText("12 Modelle gefunden");
  // The only search request is the one from opening the page; going back takes the results from the cache.
  expect(requests.search).toHaveLength(1);
});

test("keeps the results of the search when refreshing them after an hour fails", async ({ page }) => {
  await page.clock.install();
  let searchFails = false;
  const requests = await mockApi(page, { search: () => (searchFails ? { status: 500 } : { json: searchResult }) });
  await page.goto("/?query=Wasser");
  await page.getByRole("link", { name: "Wasser", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Wasser", exact: true })).toBeVisible();
  searchFails = true;
  await page.clock.fastForward("01:01:00");

  await backToSearch(page).click();

  // Opening the page, then the refresh and its one retry, which both fail.
  await expect.poll(() => requests.search.length).toBe(3);
  // Nothing visible changes when the app handles the failure correctly, so give it time to do it wrong.
  await page.waitForTimeout(500);
  await expect(resultCount(page)).toHaveText("12 Modelle gefunden");
});

test("goes back to the search with the filters it had applied", async ({ page }) => {
  await mockApi(page);
  await page.goto("/?query=Wasser");
  await openFilter(page);
  await page.getByRole("checkbox", { name: "INTERLIS 2.4" }).uncheck();
  await expect(resultCount(page)).toHaveText("5 Modelle gefunden");
  await page.getByRole("link", { name: "Wasser_Leitungen_V1", exact: true }).click();

  await backToSearch(page).click();

  await expect(resultCount(page)).toHaveText("5 Modelle gefunden");
  await expect(page.getByRole("checkbox", { name: "INTERLIS 2.4" })).not.toBeChecked();
});

test("goes back to the search on the page of the list it showed", async ({ page }) => {
  await mockApi(page);
  await page.goto("/?query=Wasser");
  await page.getByRole("navigation").getByRole("button", { name: /\b2$/ }).click();
  await page.getByRole("link", { name: "Hydrologie_V1", exact: true }).click();
  await expect(page).toHaveURL(/\/detail\/.*\/Hydrologie_V1\?query=Wasser&page=2$/);

  await backToSearch(page).click();

  await expect(modelLinks(page)).toHaveText(["SO_Naturgefahren_V1", "Hydrologie_V1"]);
  await expect(page.getByRole("navigation").getByRole("button", { name: /\b2$/ })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

test("goes back to the search in the table view", async ({ page }) => {
  await mockApi(page);
  await page.goto("/?query=Wasser");
  await page.getByRole("button", { name: "Tabelle" }).click();
  await page.getByRole("grid").getByRole("link", { name: "Wasser", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Wasser", exact: true })).toBeVisible();

  await backToSearch(page).click();

  await expect(page.getByRole("grid")).toHaveAttribute("aria-rowcount", "13");
});

test("offers the way to the search when a detail page was opened directly", async ({ page }) => {
  await mockApi(page);
  await page.goto(wasser);

  await page.getByRole("link", { name: "Zur Suche", exact: true }).click();

  await expect(page).toHaveURL(/:44416\/$/);
  await expect(resultCount(page)).toHaveCount(0);
});

test("opens a referenced model directly when exactly one model has its name", async ({ page }) => {
  await mockApi(page);
  await page.goto(wasserLeitungen);

  await page.getByRole("button", { name: "Wasser", exact: true }).click();

  await expect(page).toHaveURL(new RegExp(`${wasser}$`));
  await expect(page.getByRole("heading", { name: "Wasser", exact: true })).toBeVisible();
});

test("searches for a referenced model when no single model has its name", async ({ page }) => {
  // The stub answers every query with the same 12 models, none of which is called "Units".
  const requests = await mockApi(page);
  await page.goto(wasserLeitungen);

  await page.getByRole("button", { name: "Units", exact: true }).click();

  await expect(page).toHaveURL(/\/\?query=Units$/);
  await expect(resultCount(page)).toBeVisible();
  expect(requests.search.at(-1).get("query")).toBe("Units");
});

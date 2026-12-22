import { expect, test } from "@playwright/test";
import { model, repositories, repositoryNode } from "./fixtures/searchResult.js";
import { mockApi } from "./support/mockApi.js";
import {
  clearButton,
  expectOptions,
  filterButton,
  filterGroup,
  filterOption,
  filterPanel,
  modelLinks,
  openFilter,
  removeChip,
  resultCount,
  searchFor,
} from "./support/ui.js";

/**
 * A result with one model per entry, which gives what differs from a plain model. `host` is the host of its repository,
 * models.interlis.ch by default.
 */
function resultOf(entries) {
  const sites = new Map();
  entries.forEach(({ host = "models.interlis.ch", ...entry }, index) => {
    const site = sites.get(host) ?? { repository: { uri: `https://${host}/`, name: host, title: host }, models: [] };
    sites.set(host, site);
    site.models.push(
      model(site.repository, {
        id: index + 1,
        name: `Modell_${index + 1}`,
        schemaLanguage: "ili2_4",
        issuer: "https://www.interlis.ch",
        published: "2024-01-01",
        ...entry,
      }),
    );
  });
  const nodes = [...sites.values()].map((site) => repositoryNode(site.repository, site.models));
  return repositoryNode(repositories.interlis, [], nodes);
}

/** Opens the results of a search that finds `result`, with these filters in the URL. */
async function showResult(page, result, filters = "") {
  await mockApi(page, { search: () => ({ json: result }) });
  await page.goto(`/?query=Wasser${filters}`);
  await openFilter(page);
}

const button = (page, group, name) => filterGroup(page, group).getByRole("button", { name, exact: true });
const searchField = (page, group) => filterGroup(page, group).getByRole("textbox");
const marks = (page, group) => filterGroup(page, group).locator("mark");

// Ten cantons in the order of the list, each with one model.
const cantons = [
  ["ag", "Aargau"],
  ["ar", "Appenzell Ausserrhoden"],
  ["bl", "Basel-Landschaft"],
  ["bs", "Basel-Stadt"],
  ["be", "Bern"],
  ["gl", "Glarus"],
  ["lu", "Luzern"],
  ["sz", "Schwyz"],
  ["sg", "St. Gallen"],
  ["zh", "Zürich"],
];
const cantonResult = resultOf(
  cantons.map(([code]) => ({
    host: `models.geo.${code}.ch`,
    schemaLanguage: ["ag", "zh"].includes(code) ? "ili2_3" : "ili2_4",
  })),
);
const cantonOptions = cantons.map(([, name]) => `${name}, 1 Modell`);
const firstCantons = cantonOptions.slice(0, 8);

test.describe("short lists", () => {
  test("show eight repositories first, all of them on request and eight again", async ({ page }) => {
    await showResult(page, cantonResult);
    await expectOptions(page, "Modellablagen", firstCantons);

    await button(page, "Modellablagen", "Alle 10 anzeigen").press("Enter");

    await expectOptions(page, "Modellablagen", cantonOptions);
    // The first option that was not there before, so the keyboard goes on from there.
    await expect(filterOption(page, "St. Gallen")).toBeFocused();

    await button(page, "Modellablagen", "Weniger anzeigen").press("Enter");

    await expectOptions(page, "Modellablagen", firstCantons);
    await expect(button(page, "Modellablagen", "Alle 10 anzeigen")).toBeFocused();
    await expect(button(page, "Modellablagen", "Alle 10 anzeigen")).toBeInViewport();
  });

  test("offer neither a search nor more options when they already show them all", async ({ page }) => {
    await showResult(page, resultOf(cantons.slice(0, 8).map(([code]) => ({ host: `models.geo.${code}.ch` }))));

    await expectOptions(page, "Modellablagen", firstCantons);
    await expect(searchField(page, "Modellablagen")).toHaveCount(0);
    // The heading alone.
    await expect(filterGroup(page, "Modellablagen").getByRole("button")).toHaveCount(1);
  });

  test("give the options with models a place first and keep the order", async ({ page }) => {
    await showResult(page, cantonResult);

    await filterOption(page, "INTERLIS 2.3").check();

    const shown = [
      "Aargau, 1 Modell",
      "Appenzell Ausserrhoden, 0 Modelle",
      "Basel-Landschaft, 0 Modelle",
      "Basel-Stadt, 0 Modelle",
      "Bern, 0 Modelle",
      "Glarus, 0 Modelle",
      "Luzern, 0 Modelle",
      "Zürich, 1 Modell",
    ];
    await expectOptions(page, "Modellablagen", shown);

    // A click within the group moves nothing in it.
    await filterOption(page, "Zürich").check();

    await expect(resultCount(page)).toHaveText("1 Modell gefunden");
    await expectOptions(page, "Modellablagen", shown);
  });

  test("always show a ticked option, and keep it when it is unticked until the list is folded", async ({ page }) => {
    await showResult(page, cantonResult, "&repository=models.geo.zh.ch");
    await expectOptions(page, "Modellablagen", [...firstCantons, "Zürich, 1 Modell"]);

    await filterOption(page, "Zürich").press("Space");

    await expect(resultCount(page)).toHaveText("10 Modelle gefunden");
    await expectOptions(page, "Modellablagen", [...firstCantons, "Zürich, 1 Modell"]);
    await expect(filterOption(page, "Zürich")).toBeFocused();

    await button(page, "Modellablagen", "Alle 10 anzeigen").click();
    await button(page, "Modellablagen", "Weniger anzeigen").click();

    await expectOptions(page, "Modellablagen", firstCantons);
  });

  test("drop an option at once when its chip removes it", async ({ page }) => {
    await showResult(page, cantonResult, "&repository=models.geo.zh.ch");

    await removeChip(page, "Modellablage Zürich").click();

    await expectOptions(page, "Modellablagen", firstCantons);
  });

  test("start over with a new search and when their group opens again", async ({ page }) => {
    await showResult(page, cantonResult);
    await button(page, "Modellablagen", "Alle 10 anzeigen").click();
    await expectOptions(page, "Modellablagen", cantonOptions);

    await searchFor(page, "Boden");

    await expect(page).toHaveURL(/query=Boden/);
    await expectOptions(page, "Modellablagen", firstCantons);

    await button(page, "Modellablagen", "Alle 10 anzeigen").click();
    await expectOptions(page, "Modellablagen", cantonOptions);
    await button(page, "Modellablagen", "Modellablagen").click();
    await button(page, "Modellablagen", "Modellablagen").click();

    await expectOptions(page, "Modellablagen", firstCantons);
  });

  test("show five issuer domains first, and five offices of a selected one", async ({ page }) => {
    const domains = ["aa.ch", "bb.ch", "cc.ch", "dd.ch", "ee.ch", "ff.ch"];
    const offices = ["A1", "A2", "A3", "A4", "A5", "A6", "A7"];
    await showResult(
      page,
      resultOf([
        ...offices.map((office) => ({ issuer: `https://models.aa.ch/${office}` })),
        ...domains.slice(1).map((domain) => ({ issuer: `https://www.${domain}` })),
      ]),
    );
    const shownDomains = ["aa.ch, 7 Modelle", ...domains.slice(1, 5).map((domain) => `${domain}, 1 Modell`)];
    await expectOptions(page, "Herausgeber", shownDomains);

    await filterOption(page, "aa.ch").check();

    const shownOffices = offices.slice(0, 5).map((office) => `${office}, 1 Modell`);
    await expectOptions(page, "Herausgeber", [shownDomains[0], ...shownOffices, ...shownDomains.slice(1)]);

    const group = page.getByRole("group", { name: "aa.ch", exact: true });
    await group.getByRole("button", { name: "Alle 7 anzeigen" }).press("Enter");

    await expect(group.getByRole("checkbox")).toHaveCount(7);
    await expect(filterOption(page, "A6")).toBeFocused();

    await filterOption(page, "A7").check();
    await group.getByRole("button", { name: "Weniger anzeigen" }).click();

    await expect(group.getByRole("checkbox")).toHaveCount(6);
    await expect(filterOption(page, "A7")).toBeChecked();

    await button(page, "Herausgeber", "Alle 6 anzeigen").click();

    await expect(filterOption(page, "ff.ch")).toBeFocused();
  });
});

test.describe("search in a group", () => {
  test("filters while typing, without regard to accents and case, and marks the match", async ({ page }) => {
    await showResult(page, cantonResult);
    const field = page.getByRole("textbox", { name: "Modellablage suchen" });

    await field.fill("ZURI");

    await expectOptions(page, "Modellablagen", ["Zürich, 1 Modell"]);
    await expect(marks(page, "Modellablagen")).toHaveText(["Züri"]);
    await expect(button(page, "Modellablagen", "Alle 10 anzeigen")).toHaveCount(0);
    await expect(filterGroup(page, "Modellablagen").getByText("1 Treffer")).toBeAttached();

    // Also in the address, models.geo.sz.ch.
    await field.fill("sz");

    await expectOptions(page, "Modellablagen", ["Schwyz, 1 Modell"]);
    await expect(marks(page, "Modellablagen")).toHaveText(["sz"]);

    // Every match shows, also those beyond the short list.
    await field.fill("models.geo");

    await expectOptions(page, "Modellablagen", cantonOptions);
  });

  test("says when nothing matches", async ({ page }) => {
    await showResult(page, cantonResult);

    await searchField(page, "Modellablagen").fill("Genf & Co");

    await expect(page.getByText("Keine Modellablage für «Genf & Co»", { exact: true })).toBeVisible();
    await expect(filterGroup(page, "Modellablagen").getByRole("checkbox")).toHaveCount(0);
  });

  test("is cleared with Escape and with its button, which keep the focus in the field", async ({ page }) => {
    await showResult(page, cantonResult);
    const field = searchField(page, "Modellablagen");
    await field.fill("bern");
    await expectOptions(page, "Modellablagen", ["Bern, 1 Modell"]);

    await field.press("Escape");

    await expect(field).toHaveValue("");
    await expect(field).toBeFocused();
    await expectOptions(page, "Modellablagen", firstCantons);

    await field.fill("bern");
    await clearButton(filterPanel(page)).click();

    await expect(field).toHaveValue("");
    await expect(field).toBeFocused();
    await expect(clearButton(filterPanel(page))).toHaveCount(0);
  });

  test("keeps its text when hits are ticked, and leaves unticked ones out of the short list", async ({ page }) => {
    await showResult(page, cantonResult);
    const field = searchField(page, "Modellablagen");
    await field.fill("gallen");
    await filterOption(page, "St. Gallen").check();
    await field.fill("zürich");
    await filterOption(page, "Zürich").check();

    await expect(field).toHaveValue("zürich");
    await expect(resultCount(page)).toHaveText("2 Modelle gefunden");

    await filterOption(page, "Zürich").uncheck();
    await field.fill("");

    await expectOptions(page, "Modellablagen", [...firstCantons, "St. Gallen, 1 Modell"]);
  });

  test("starts empty after a new model search", async ({ page }) => {
    await showResult(page, cantonResult);
    await searchField(page, "Modellablagen").fill("bern");
    await expectOptions(page, "Modellablagen", ["Bern, 1 Modell"]);

    await searchFor(page, "Boden");

    await expect(page).toHaveURL(/query=Boden/);
    await expect(searchField(page, "Modellablagen")).toHaveValue("");
    await expectOptions(page, "Modellablagen", firstCantons);
  });

  test("takes the first Escape in the drawer, which the second one closes", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await showResult(page, cantonResult);
    const field = searchField(page, "Modellablagen");
    await field.fill("bern");

    await field.press("Escape");

    await expect(field).toHaveValue("");
    await expect(filterPanel(page)).toBeVisible();

    await field.press("Escape");

    await expect(filterPanel(page)).toHaveCount(0);
    await expect(filterButton(page)).toBeFocused();
  });
});

test.describe("search for issuers", () => {
  const issuerResult = resultOf([
    ...["ARE", "ASTRA", "BAFU", "BAKOM", "BAV", "BLW"].map((office) => ({
      issuer: `https://models.geo.admin.ch/${office}`,
      name: `${office}_V1`,
    })),
    { issuer: "https://www.blw.admin.ch", name: "BLW_V2" },
    { issuer: "https://models.geo.so.ch/AFU" },
    { issuer: "https://agi.so.ch" },
    { issuer: "https://geodaten.sz.ch/Bafu-Kopie" },
  ]);

  test("shows matching offices under their domain, also one that is not selected", async ({ page }) => {
    await showResult(page, issuerResult);
    // Three domains fit the short list, but the offices of admin.ch do not.
    await expectOptions(page, "Herausgeber", ["admin.ch, 7 Modelle", "so.ch, 2 Modelle", "sz.ch, 1 Modell"]);

    await page.getByRole("textbox", { name: "Herausgeber suchen" }).fill("bafu");

    // The only issuer of sz.ch shows as the domain, with the address that matches.
    await expectOptions(page, "Herausgeber", ["admin.ch, 7 Modelle", "BAFU, 1 Modell", "sz.ch, 1 Modell"]);
    await expect(filterOption(page, "sz.ch")).toHaveAccessibleDescription("geodaten.sz.ch/Bafu-Kopie");
    await expect(filterGroup(page, "Herausgeber").getByText("2 Treffer")).toBeAttached();

    await filterOption(page, "BAFU").check();

    await expect(modelLinks(page)).toHaveText(["BAFU_V1"]);
    await expect(page).toHaveURL(/issuer=admin\.ch%2Fbafu$/);
    await expect(filterOption(page, "admin.ch")).toBeChecked({ indeterminate: true });
  });

  test("finds an office by any of its addresses and marks the match in each", async ({ page }) => {
    await showResult(page, issuerResult);

    await searchField(page, "Herausgeber").fill("blw");

    await expectOptions(page, "Herausgeber", ["admin.ch, 7 Modelle", "BLW, 2 Modelle"]);
    await expect(marks(page, "Herausgeber")).toHaveText(["BLW", "blw", "BLW"]);
  });

  test("shows a domain found by its own name without its offices until it is selected", async ({ page }) => {
    await showResult(page, issuerResult);

    await searchField(page, "Herausgeber").fill("admin");

    await expectOptions(page, "Herausgeber", ["admin.ch, 7 Modelle"]);

    await filterOption(page, "admin.ch").check();

    // All six of them, as during any search.
    await expect(page.getByRole("group", { name: "admin.ch", exact: true }).getByRole("checkbox")).toHaveCount(6);
  });

  test("says when no issuer matches", async ({ page }) => {
    await showResult(page, issuerResult);

    await searchField(page, "Herausgeber").fill("xyz");

    await expect(page.getByText("Kein Herausgeber für «xyz»", { exact: true })).toBeVisible();
  });
});

test.describe("referenced models", () => {
  const referencesResult = resultOf([
    { dependsOnModel: ["Units", "GeometryCHLV95_V1", "Basis_A"] },
    { dependsOnModel: ["Units", "GeometryCHLV95_V1", "Basis_B"], schemaLanguage: "ili2_3" },
    { dependsOnModel: ["Units", "Basis_C", "Basis_D", "Units", ""] },
    { dependsOnModel: [] },
  ]);
  const openReferences = (page) => button(page, "Referenzierte Modelle", "Referenzierte Modelle").click();

  test("are listed by how many models reference them, then by name, the first five at once", async ({ page }) => {
    await showResult(page, referencesResult);
    await openReferences(page);
    const firstNames = [
      "Units, 3 Modelle",
      "GeometryCHLV95_V1, 2 Modelle",
      "Basis_A, 1 Modell",
      "Basis_B, 1 Modell",
      "Basis_C, 1 Modell",
    ];
    await expectOptions(page, "Referenzierte Modelle", firstNames);

    await button(page, "Referenzierte Modelle", "Alle 6 anzeigen").click();

    await expectOptions(page, "Referenzierte Modelle", [...firstNames, "Basis_D, 1 Modell"]);
  });

  test("filter the results, and count under the filters of the other groups", async ({ page }) => {
    await showResult(page, referencesResult);
    await openReferences(page);
    await page.getByRole("textbox", { name: "Modell suchen", exact: true }).fill("chlv95");
    await expectOptions(page, "Referenzierte Modelle", ["GeometryCHLV95_V1, 2 Modelle"]);

    await filterOption(page, "GeometryCHLV95_V1").check();

    await expect(modelLinks(page)).toHaveText(["Modell_1", "Modell_2"]);
    await expect(page).toHaveURL(/referencedModels=GeometryCHLV95_V1$/);
    await expect(filterOption(page, "INTERLIS 2.4", 1)).toBeVisible();

    await searchField(page, "Referenzierte Modelle").fill("");
    await filterOption(page, "INTERLIS 2.3").check();

    // The order stays that of the unfiltered result.
    await expectOptions(page, "Referenzierte Modelle", [
      "Units, 1 Modell",
      "GeometryCHLV95_V1, 1 Modell",
      "Basis_A, 0 Modelle",
      "Basis_B, 1 Modell",
      "Basis_C, 0 Modelle",
    ]);
    await expect(filterOption(page, "Basis_A")).toBeDisabled();
  });

  test("mark a match whose accents are characters of their own", async ({ page }) => {
    const decomposed = "Gewässer".normalize("NFD");
    await showResult(page, resultOf([{ dependsOnModel: [`SO_${decomposed}_V1`, "A", "B", "C", "D", "E"] }]));
    await openReferences(page);

    await searchField(page, "Referenzierte Modelle").fill("gewässer");

    await expect(marks(page, "Referenzierte Modelle")).toHaveText([decomposed]);
  });

  test("keep a selected one that the result lacks, and leave the group out without any", async ({ page }) => {
    await showResult(page, resultOf([{}, {}]), "&referencedModels=Units");
    await expectOptions(page, "Referenzierte Modelle", ["Units, 0 Modelle"]);
    await filterOption(page, "Units").focus();

    await page.keyboard.press("Space");

    await expect(filterGroup(page, "Referenzierte Modelle")).toHaveCount(0);
    await expect(resultCount(page)).toHaveText("2 Modelle gefunden");
    // The group is gone with its only option, so the control before it takes the focus.
    expect(await filterPanel(page).evaluate((panel) => panel.contains(document.activeElement))).toBe(true);
  });
});

test.describe("focus when an unticked option goes away", () => {
  const issuerResult = resultOf([
    { issuer: "https://www.vd.ch" },
    { issuer: "https://www.vd.ch" },
    { issuer: "https://www.sz.ch", schemaLanguage: "ili2_3" },
  ]);

  for (const { title, filters, option, group, next } of [
    {
      title: "a repository",
      filters: "&repository=models.geo.be.ch",
      option: "Bern",
      group: "Modellablagen",
      next: "INTERLIS",
    },
    {
      title: "a schema language",
      filters: "&schemaLanguage=ili1",
      option: "INTERLIS 1",
      group: "Schemasprache",
      next: "INTERLIS 2.3",
    },
    {
      title: "an issuer domain",
      filters: "&issuer=admin.ch",
      option: "admin.ch",
      group: "Herausgeber",
      next: "sz.ch",
    },
  ]) {
    test(`moves to the nearest option after ${title} that the result lacks`, async ({ page }) => {
      await showResult(page, issuerResult, filters);
      await filterOption(page, option, 0).focus();

      await page.keyboard.press("Space");

      await expect(filterOption(page, option)).toHaveCount(0);
      await expect(filterGroup(page, group).getByRole("checkbox", { name: `${next}, ` })).toBeFocused();
    });
  }

  test("moves to the nearest option when the unticked one turns disabled", async ({ page }) => {
    // The other group leaves INTERLIS 2.4 without a model, so unticking it disables it.
    await showResult(page, issuerResult, "&issuer=sz.ch&schemaLanguage=ili2_4");
    await expect(resultCount(page)).toHaveText("0 Modelle gefunden");
    await filterOption(page, "INTERLIS 2.4", 0).focus();

    await page.keyboard.press("Space");

    await expect(filterOption(page, "INTERLIS 2.4", 0)).toBeDisabled();
    await expect(filterOption(page, "INTERLIS 2.3", 1)).toBeFocused();
  });

  test("moves to the heading of the group when no option of it can be ticked", async ({ page }) => {
    await showResult(page, issuerResult, "&issuer=sz.ch&issuer=vd.ch&repository=models.geo.be.ch&schemaLanguage=ili1");
    await filterOption(page, "Bern", 0).focus();

    await page.keyboard.press("Space");

    await expect(filterOption(page, "INTERLIS", 0)).toBeDisabled();
    await expect(button(page, "Modellablagen", "Modellablagen")).toBeFocused();
  });

  test("stays on an option that is still there", async ({ page }) => {
    await showResult(page, issuerResult, "&schemaLanguage=ili2_4");
    await filterOption(page, "INTERLIS 2.4").focus();

    await page.keyboard.press("Space");

    await expect(resultCount(page)).toHaveText("3 Modelle gefunden");
    await expect(filterOption(page, "INTERLIS 2.4")).toBeFocused();
  });
});

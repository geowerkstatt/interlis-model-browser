import { expect, test } from "@playwright/test";
import { model, repositoryNode, searchResult } from "./fixtures/searchResult.js";
import { mockApi } from "./support/mockApi.js";
import {
  expectOptions,
  filterOption,
  filterPanel,
  modelLinks,
  openFilter,
  removeChip,
  resultCount,
  searchFor,
} from "./support/ui.js";

test.beforeEach(async ({ page }) => {
  await mockApi(page);
  await page.goto("/?query=Wasser");
  await expect(resultCount(page)).toHaveText("12 Modelle gefunden");
  await openFilter(page);
});

const checkbox = (page, name) => page.getByRole("checkbox", { name, exact: true });

/** The switch that leaves only the models that match the search term themselves. */
const directHitsSwitch = (page) => page.getByRole("switch", { name: "Nur direkte Treffer", exact: true });

test("offers the values of the results, none selected, each with its number of models", async ({ page }) => {
  await expectOptions(page, "Modellablagen", ["Bund, 5 Modelle", "Solothurn, 4 Modelle", "INTERLIS, 3 Modelle"]);
  // The most frequent issuers first, models without one last.
  await expectOptions(page, "Herausgeber", [
    "admin.ch, 5 Modelle",
    "so.ch, 4 Modelle",
    "interlis.ch, 2 Modelle",
    "Ohne Angabe, 1 Modell",
  ]);
  await expectOptions(page, "Schemasprache", [
    "INTERLIS 2.4, 7 Modelle",
    "INTERLIS 2.3, 4 Modelle",
    "INTERLIS 1, 1 Modell",
  ]);
  for (const option of await filterPanel(page).getByRole("checkbox").all()) {
    await expect(option).not.toBeChecked();
  }
});

test("lists the repositories by short name: Confederation, KGK-CGC, cantons alphabetically, then the others", async ({
  page,
}) => {
  let nextId = 100;
  const site = (uri, name, title) => {
    const repository = { uri, name, title };
    const id = nextId++;
    return repositoryNode(repository, [
      model(repository, { id, name: `Modell_${id}`, schemaLanguage: "ili2_4", issuer: null, published: "2024-01-01" }),
    ]);
  };
  const result = {
    ...searchResult,
    subsidiarySites: [
      ...searchResult.subsidiarySites,
      site("https://models.lisag.ch/ur/", "models.lisag.ch/ur", "LISAG"),
      site("https://models.geo.be.ch/", "models.geo.be.ch", "Kanton Bern"),
      site("https://models.example.org/", "models.example.org", "Beispielablage"),
      site("https://models.kgk-cgc.ch/", "models.kgk-cgc.ch", "KGK"),
      site("https://models.geo.ag.ch/", "models.geo.ag.ch", "Kanton Aargau"),
    ],
  };
  await mockApi(page, { search: () => ({ json: result }) });
  await page.goto("/?query=Wasser");
  await openFilter(page);

  await expectOptions(page, "Modellablagen", [
    "Bund, 5 Modelle",
    "KGK-CGC, 1 Modell",
    "Aargau, 1 Modell",
    "Bern, 1 Modell",
    "Solothurn, 4 Modelle",
    "Uri, 1 Modell",
    "Beispielablage, 1 Modell",
    "INTERLIS, 3 Modelle",
  ]);
  // The address of a repository describes its checkbox.
  await expect(filterOption(page, "Solothurn")).toHaveAccessibleDescription("geo.so.ch/models");
  await expect(filterOption(page, "Uri")).toHaveAccessibleDescription("models.lisag.ch/ur");
});

test("sorts the schema languages by version, the newest first", async ({ page }) => {
  await expectOptions(page, "Schemasprache", [
    "INTERLIS 2.4, 7 Modelle",
    "INTERLIS 2.3, 4 Modelle",
    "INTERLIS 1, 1 Modell",
  ]);
});

test("applies a selection as soon as it changes and puts the selected values into the URL", async ({ page }) => {
  await filterOption(page, "INTERLIS 2.4").check();

  await expect(resultCount(page)).toHaveText("7 Modelle gefunden");
  await expect(page).toHaveURL(/\/\?query=Wasser&schemaLanguage=ili2_4$/);
  await expect(page.getByRole("button", { name: "Filter anwenden" })).toHaveCount(0);
});

test("combines the values of a group with or and the groups with and", async ({ page }) => {
  await filterOption(page, "INTERLIS 2.3").check();
  await filterOption(page, "INTERLIS 1").check();
  await expect(resultCount(page)).toHaveText("5 Modelle gefunden");

  await filterOption(page, "Bund").check();

  await expect(modelLinks(page)).toHaveText(["Gewaesserschutz_V1", "Fischerei_V1", "Grundwasser_V1_1"]);
  await expect(page).toHaveURL(/\/\?query=Wasser&schemaLanguage=ili2_3&schemaLanguage=ili1&repository=geo\.admin\.ch$/);
});

test("counts each option under the filters of the other groups and disables options without models", async ({
  page,
}) => {
  await filterOption(page, "INTERLIS 1").check();

  // The other schema languages stay selectable with the numbers they would add.
  await expectOptions(page, "Schemasprache", [
    "INTERLIS 2.4, 7 Modelle",
    "INTERLIS 2.3, 4 Modelle",
    "INTERLIS 1, 1 Modell",
  ]);
  await expect(filterOption(page, "INTERLIS 2.4")).toBeEnabled();
  await expectOptions(page, "Modellablagen", ["Bund, 1 Modell", "Solothurn, 0 Modelle", "INTERLIS, 0 Modelle"]);
  await expect(filterOption(page, "Bund")).toBeEnabled();
  await expect(filterOption(page, "Solothurn")).toBeDisabled();
  await expect(filterOption(page, "INTERLIS")).toBeDisabled();
});

test("applies the selections of a shared link", async ({ page }) => {
  await page.goto(
    "/?query=Wasser&repository=interlis.ch&repository=so.ch&referencedModels=Units&updatedFrom=2020-01-01",
  );

  // Wasser is older, Abwasser_V2 and SO_Wasserrechte_V1 reference no Units, and the Bund models are not selected.
  await expect(modelLinks(page)).toHaveText(["Wasser_Leitungen_V1", "SO_Naturgefahren_V1"]);
  await expect(checkbox(page, "INTERLIS, 1 Modell")).toBeChecked();
  await expect(checkbox(page, "Solothurn, 1 Modell")).toBeChecked();
  await expect(checkbox(page, "Bund, 0 Modelle")).not.toBeChecked();
});

test("ignores the excluded values of links from earlier versions", async ({ page }) => {
  await page.goto("/?query=Wasser&excludedSchemaLanguages=ili2_4&excludedRepositories=geo.admin.ch&excludedIssuers=-");

  await expect(resultCount(page)).toHaveText("12 Modelle gefunden");
  await expect(filterOption(page, "INTERLIS 2.4")).not.toBeChecked();
  await expect(filterOption(page, "Bund")).not.toBeChecked();
});

test("keeps the selection in a new search", async ({ page }) => {
  await filterOption(page, "Bund").check();
  await filterOption(page, "Solothurn").check();
  await expect(resultCount(page)).toHaveText("9 Modelle gefunden");

  await searchFor(page, "Wasser");

  await expect(page).toHaveURL(/\/\?query=Wasser&repository=geo\.admin\.ch&repository=so\.ch$/);
  await expect(resultCount(page)).toHaveText("9 Modelle gefunden");
  await expect(filterOption(page, "Bund")).toBeChecked();
});

test("keeps a selected value that a new search lacks, with no models, until its chip removes it", async ({ page }) => {
  const [geoAdmin] = searchResult.subsidiarySites;
  const grundwasser = geoAdmin.models.filter((found) => found.name === "Grundwasser_V1_1");
  const onlyGrundwasser = {
    ...searchResult,
    models: [],
    subsidiarySites: [{ ...geoAdmin, models: grundwasser, subsidiarySites: [] }],
  };
  await mockApi(page, {
    search: (params) => ({ json: params.get("query") === "Grundwasser" ? onlyGrundwasser : searchResult }),
  });
  await filterOption(page, "INTERLIS 2.4").check();
  await expect(resultCount(page)).toHaveText("7 Modelle gefunden");

  await searchFor(page, "Grundwasser");

  await expect(resultCount(page)).toHaveText("0 Modelle gefunden");
  await expect(
    page.getByText("Die Suche findet 1 Modell, die aktiven Filter blenden es aus.", { exact: true }),
  ).toBeVisible();
  await expect(checkbox(page, "INTERLIS 2.4, 0 Modelle")).toBeChecked();
  await expect(checkbox(page, "INTERLIS 2.4, 0 Modelle")).toBeEnabled();

  await removeChip(page, "Schemasprache INTERLIS 2.4").click();

  await expect(resultCount(page)).toHaveText("1 Modell gefunden");
  await expect(checkbox(page, "INTERLIS 2.4, 0 Modelle")).toHaveCount(0);
  await expect(resultCount(page)).toBeFocused();
});

test("resets every filter from the hint when the filters hide every model", async ({ page }) => {
  await page.goto("/?query=Wasser&schemaLanguage=ili2_2");
  await expect(resultCount(page)).toHaveText("0 Modelle gefunden");

  await page.getByRole("button", { name: "Alle Filter zurücksetzen" }).click();

  await expect(resultCount(page)).toHaveText("12 Modelle gefunden");
  await expect(page).toHaveURL(/\/\?query=Wasser$/);
  await expect(resultCount(page)).toBeFocused();
});

test("shows a chip for each active filter, removable one by one or all at once", async ({ page }) => {
  await page.goto(
    "/?query=Wasser&repository=so.ch&schemaLanguage=ili2_4&updatedFrom=2020-01-01&updatedTo=2026-12-31&hideReferencedModelResults=true",
  );
  const chips = page.getByRole("list", { name: "Aktive Filter" }).getByRole("listitem");
  await expect(chips).toHaveCount(4);
  await expect(removeChip(page, "Modellablage Solothurn")).toBeVisible();
  await expect(removeChip(page, "Schemasprache INTERLIS 2.4")).toBeVisible();
  await expect(removeChip(page, "Aktualisiert 01.01.2020 bis 31.12.2026")).toBeVisible();
  await expect(removeChip(page, "Treffer nur direkte")).toBeVisible();
  await expect(resultCount(page)).toHaveText("1 Modell gefunden");

  await removeChip(page, "Modellablage Solothurn").click();

  await expect(chips).toHaveCount(3);
  await expect(removeChip(page, "Schemasprache INTERLIS 2.4")).toBeFocused();
  await expect(resultCount(page)).toHaveText("3 Modelle gefunden");

  await page
    .getByRole("list", { name: "Aktive Filter" })
    .locator("..")
    .getByRole("button", { name: "Alle zurücksetzen" })
    .click();

  await expect(chips).toHaveCount(0);
  await expect(resultCount(page)).toHaveText("12 Modelle gefunden");
  await expect(page).toHaveURL(/\/\?query=Wasser$/);
});

test("filters by schema language", async ({ page }) => {
  await filterOption(page, "INTERLIS 2.3").check();
  await filterOption(page, "INTERLIS 1").check();

  await expect(resultCount(page)).toHaveText("5 Modelle gefunden");
  await expect(modelLinks(page)).toHaveText([
    "Wasser_Leitungen_V1",
    "Gewaesserschutz_V1",
    "Fischerei_V1",
    "SO_Gewaesser_V1",
    "Grundwasser_V1_1",
  ]);
});

test("filters by repository without the repositories below it", async ({ page }) => {
  await filterOption(page, "Bund").check();

  await expect(modelLinks(page)).toHaveText([
    "Wasserbau_V2",
    "Gewaesserschutz_V1",
    "Fischerei_V1",
    "Grundwasser_V1_1",
    "Hydrologie_V1",
  ]);
});

test("filters by referenced model", async ({ page }) => {
  await page.getByRole("button", { name: "Referenzierte Modelle", exact: true }).click();
  await filterOption(page, "CHAdminCodes_V1").check();

  await expect(modelLinks(page)).toHaveText(["SO_Wasserrechte_V1"]);
});

test("hides the results found through referenced models and tells how many they are", async ({ page }) => {
  await expect(directHitsSwitch(page)).toHaveAccessibleDescription(
    "Blendet 2 Modelle aus, die nur über ein referenziertes Modell gefunden wurden.",
  );

  await directHitsSwitch(page).check();

  await expect(resultCount(page)).toHaveText("10 Modelle gefunden");
  await expect(page).toHaveURL(/\/\?query=Wasser&hideReferencedModelResults=true$/);
  await expect(directHitsSwitch(page)).toHaveAccessibleDescription(
    "2 Modelle ausgeblendet, die nur über ein referenziertes Modell gefunden wurden.",
  );
});

test("counts the results found through referenced models under the other filters", async ({ page }) => {
  await filterOption(page, "Bund").check();

  await expect(directHitsSwitch(page)).toHaveAccessibleDescription(
    "Blendet 1 Modell aus, das nur über ein referenziertes Modell gefunden wurde.",
  );
});

test("offers to hide the results found through referenced models only when there are any", async ({ page }) => {
  await mockApi(page, { search: () => ({ json: { ...searchResult, subsidiarySites: [] } }) });
  await page.goto("/?query=Wasser");
  await openFilter(page);

  await expect(filterOption(page, "INTERLIS 2.4")).toBeVisible();
  await expect(directHitsSwitch(page)).toHaveCount(0);
});

test("keeps the switch for direct hits while it is on, and the focus when it goes", async ({ page }) => {
  await mockApi(page, {
    search: (params) => ({
      json: params.get("query") === "Abwasser" ? { ...searchResult, subsidiarySites: [] } : searchResult,
    }),
  });
  await directHitsSwitch(page).check();
  await searchFor(page, "Abwasser");
  await expect(resultCount(page)).toHaveText("3 Modelle gefunden");
  await expect(directHitsSwitch(page)).toBeChecked();

  await directHitsSwitch(page).press("Space");

  await expect(directHitsSwitch(page)).toHaveCount(0);
  await expect(page).toHaveURL(/\/\?query=Abwasser$/);
  await expect(filterPanel(page).getByRole("button", { name: "Modellablagen" })).toBeFocused();
});

test("hides the results found through referenced models together with another filter", async ({ page }) => {
  await filterOption(page, "INTERLIS 2.4").check();
  await filterOption(page, "INTERLIS 2.3").check();
  await directHitsSwitch(page).check();

  // 12 models without Grundwasser_V1_1 (INTERLIS 1), Hydrologie_V1 and SO_Naturgefahren_V1 (dependsOnModel results).
  await expect(resultCount(page)).toHaveText("9 Modelle gefunden");
  await expect(modelLinks(page)).toHaveText([
    "Wasser",
    "Wasserbau_V2",
    "Wasser_Leitungen_V1",
    "SO_Wasserrechte_V1",
    "Abwasser_V2",
    "Gewaesserschutz_V1",
    "Fischerei_V1",
    "SO_Gewaesser_V1",
    "SO_Wald_V1",
  ]);
});

test("brings back all results with reset", async ({ page }) => {
  await filterOption(page, "INTERLIS 2.4").check();
  await expect(resultCount(page)).toHaveText("7 Modelle gefunden");

  await filterPanel(page).getByRole("button", { name: "Alle zurücksetzen", exact: true }).click();

  await expect(resultCount(page)).toHaveText("12 Modelle gefunden");
});

test("keeps the applied filters after a reload (#304)", async ({ page }) => {
  await filterOption(page, "INTERLIS 2.4").check();
  await expect(resultCount(page)).toHaveText("7 Modelle gefunden");

  await page.reload();

  await expect(resultCount(page)).toHaveText("7 Modelle gefunden");
});

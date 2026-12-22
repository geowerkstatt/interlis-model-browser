import { expect, test } from "@playwright/test";
import { searchResult } from "./fixtures/searchResult.js";
import { mockApi } from "./support/mockApi.js";
import { modelLinks, openFilter, resultCount, searchFor } from "./support/ui.js";

test.beforeEach(async ({ page }) => {
  await mockApi(page);
  await page.goto("/?query=Wasser");
  await expect(resultCount(page)).toHaveText("12 Modelle gefunden");
  await openFilter(page);
});

const checkbox = (page, name) => page.getByRole("checkbox", { name, exact: true });

/** Types a date into an MUI X date field. Its sections are spinbuttons named in the UI language. */
async function enterDate(field, day, month, year) {
  await field.click();
  await field.getByRole("spinbutton", { name: "Tag" }).fill(day);
  await field.getByRole("spinbutton", { name: "Monat" }).fill(month);
  await field.getByRole("spinbutton", { name: "Jahr" }).fill(year);
}

test("offers the schema languages, issuers and repositories of the results, all selected", async ({ page }) => {
  const options = [
    "INTERLIS 1",
    "INTERLIS 2.3",
    "INTERLIS 2.4",
    "-",
    "https://www.interlis.ch/models",
    "https://www.geo.admin.ch",
    "https://geo.so.ch",
    "models.interlis.ch",
    "models.geo.admin.ch",
    "geo.so.ch",
  ];
  for (const option of options) {
    await expect(checkbox(page, option)).toBeChecked();
  }
  await expect(checkbox(page, "INTERLIS 2.2")).toHaveCount(0);
});

test("lists sibling repositories alphabetically by the host name it shows (#246)", async ({ page }) => {
  // The ilisite names sort the other way round: "geo.admin.ch" before "so.ch".
  const [geoAdmin] = searchResult.subsidiarySites;
  const [solothurn] = geoAdmin.subsidiarySites;
  const siblings = { ...searchResult, subsidiarySites: [{ ...geoAdmin, subsidiarySites: [] }, solothurn] };
  await mockApi(page, { search: () => ({ json: siblings }) });
  await page.goto("/?query=Wasser");
  await openFilter(page);

  const repositories = page.getByRole("tree").getByRole("checkbox");
  await expect(repositories).toHaveCount(3);
  await expect(repositories.nth(0)).toHaveAccessibleName("models.interlis.ch");
  await expect(repositories.nth(1)).toHaveAccessibleName("geo.so.ch");
  await expect(repositories.nth(2)).toHaveAccessibleName("models.geo.admin.ch");
});

test("applies a filter as soon as it changes and puts it into the URL", async ({ page }) => {
  await checkbox(page, "INTERLIS 2.4").uncheck();

  await expect(resultCount(page)).toHaveText("5 Modelle gefunden");
  await expect(page).toHaveURL(/\/\?query=Wasser&excludedSchemaLanguages=ili2_4$/);
  await expect(page.getByRole("button", { name: "Filter anwenden" })).toHaveCount(0);
});

test("applies the filters of a shared link", async ({ page }) => {
  await page.goto(
    "/?query=Wasser&excludedRepositories=geo.admin.ch&excludedIssuers=-&referencedModels=Units&updatedFrom=2020-01-01",
  );

  // Wasser is older and Abwasser_V2 has no issuer; neither the models of geo.admin.ch nor those without Units remain.
  await expect(modelLinks(page)).toHaveText(["Wasser_Leitungen_V1", "SO_Naturgefahren_V1"]);
  await expect(checkbox(page, "models.geo.admin.ch")).not.toBeChecked();
  await expect(checkbox(page, "geo.so.ch")).toBeChecked();
  await expect(checkbox(page, "-")).not.toBeChecked();
});

test("starts a new search without the filters and on the first page", async ({ page }) => {
  await checkbox(page, "INTERLIS 2.4").uncheck();
  await expect(resultCount(page)).toHaveText("5 Modelle gefunden");

  await searchFor(page, "Wasser");

  await expect(resultCount(page)).toHaveText("12 Modelle gefunden");
  await expect(page).toHaveURL(/\/\?query=Wasser$/);
});

test("filters by schema language", async ({ page }) => {
  await checkbox(page, "INTERLIS 2.4").uncheck();

  await expect(resultCount(page)).toHaveText("5 Modelle gefunden");
  await expect(modelLinks(page)).toHaveText([
    "Wasser_Leitungen_V1",
    "Gewaesserschutz_V1",
    "Fischerei_V1",
    "SO_Gewaesser_V1",
    "Grundwasser_V1_1",
  ]);
});

test("filters by issuer, including models without one", async ({ page }) => {
  await checkbox(page, "https://www.interlis.ch/models").uncheck();
  await checkbox(page, "https://www.geo.admin.ch").uncheck();
  await checkbox(page, "https://geo.so.ch").uncheck();

  await expect(resultCount(page)).toHaveText("1 Modell gefunden");
  await expect(modelLinks(page)).toHaveText(["Abwasser_V2"]);
});

test("filters by repository together with its sub-repositories", async ({ page }) => {
  await checkbox(page, "models.geo.admin.ch").uncheck();
  await expect(checkbox(page, "geo.so.ch")).not.toBeChecked();

  await expect(modelLinks(page)).toHaveText(["Wasser", "Abwasser_V2", "Wasser_Leitungen_V1"]);
});

test("filters by referenced model", async ({ page }) => {
  await page.getByRole("button", { name: "Referenzierte Modelle", exact: true }).click();
  await page.getByPlaceholder("Modellbezeichnung").click();
  await page.getByRole("option", { name: "CHAdminCodes_V1" }).click();

  await expect(modelLinks(page)).toHaveText(["SO_Wasserrechte_V1"]);
});

test("filters by publishing date", async ({ page }) => {
  const dateFields = page.getByRole("group").filter({ has: page.getByRole("spinbutton") });
  await enterDate(dateFields.nth(0), "01", "01", "2025");
  await enterDate(dateFields.nth(1), "31", "12", "2025");

  await expect(modelLinks(page)).toHaveText(["Wasserbau_V2", "Hydrologie_V1"]);
});

test("hides the results found through referenced models", async ({ page }) => {
  await page.getByLabel("Resultate, die sich auf referenzierte Modelle beziehen, ausblenden").check();

  await expect(resultCount(page)).toHaveText("10 Modelle gefunden");
});

test("hides the results found through referenced models together with another filter", async ({ page }) => {
  await checkbox(page, "INTERLIS 1").uncheck();
  await page.getByLabel("Resultate, die sich auf referenzierte Modelle beziehen, ausblenden").check();

  // 12 models without Grundwasser_V1_1 (INTERLIS 1), Hydrologie_V1 and SO_Naturgefahren_V1 (dependsOnModel results).
  await expect(resultCount(page)).toHaveText("9 Modelle gefunden");
  await expect(modelLinks(page)).toHaveText([
    "Wasser",
    "Wasserbau_V2",
    "SO_Wasserrechte_V1",
    "Abwasser_V2",
    "Wasser_Leitungen_V1",
    "Gewaesserschutz_V1",
    "Fischerei_V1",
    "SO_Gewaesser_V1",
    "SO_Wald_V1",
  ]);
});

test("brings back all results with reset", async ({ page }) => {
  await checkbox(page, "INTERLIS 2.4").uncheck();
  await expect(resultCount(page)).toHaveText("5 Modelle gefunden");

  await page.getByRole("button", { name: "Alle zurücksetzen", exact: true }).click();

  await expect(resultCount(page)).toHaveText("12 Modelle gefunden");
});

test("keeps the applied filters after a reload (#304)", async ({ page }) => {
  await checkbox(page, "INTERLIS 2.4").uncheck();
  await expect(resultCount(page)).toHaveText("5 Modelle gefunden");

  await page.reload();

  await expect(resultCount(page)).toHaveText("5 Modelle gefunden");
});

import { expect, test } from "@playwright/test";
import { mockApi } from "./support/mockApi.js";
import { applyFilter, modelLinks, openFilter, resultCount } from "./support/ui.js";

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

test("enables the apply button only after a filter changes", async ({ page }) => {
  const apply = page.getByRole("button", { name: "Filter anwenden" });
  await expect(apply).toBeDisabled();

  await checkbox(page, "INTERLIS 2.4").uncheck();

  await expect(apply).toBeEnabled();
});

test("filters by schema language", async ({ page }) => {
  await checkbox(page, "INTERLIS 2.4").uncheck();

  await applyFilter(page);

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

  await applyFilter(page);

  await expect(resultCount(page)).toHaveText("1 Modell gefunden");
  await expect(modelLinks(page)).toHaveText(["Abwasser_V2"]);
});

test("filters by repository together with its sub-repositories", async ({ page }) => {
  await checkbox(page, "models.geo.admin.ch").uncheck();
  await expect(checkbox(page, "geo.so.ch")).not.toBeChecked();

  await applyFilter(page);

  await expect(modelLinks(page)).toHaveText(["Wasser", "Abwasser_V2", "Wasser_Leitungen_V1"]);
});

test("filters by referenced model", async ({ page }) => {
  await page.getByPlaceholder("Modellbezeichnung").click();
  await page.getByRole("option", { name: "CHAdminCodes_V1" }).click();

  await applyFilter(page);

  await expect(modelLinks(page)).toHaveText(["SO_Wasserrechte_V1"]);
});

test("filters by publishing date", async ({ page }) => {
  const dateFields = page.getByRole("group").filter({ has: page.getByRole("spinbutton") });
  await enterDate(dateFields.nth(0), "01", "01", "2025");
  await enterDate(dateFields.nth(1), "31", "12", "2025");

  await applyFilter(page);

  await expect(modelLinks(page)).toHaveText(["Wasserbau_V2", "Hydrologie_V1"]);
});

// The switch is not part of the filter form (Filter.jsx), so turning it on alone leaves "Filter anwenden" disabled.
test.fixme("hides the results found through referenced models", async ({ page }) => {
  await page.getByLabel("Resultate die sich auf referenzierte Modelle beziehen ausblenden").check();

  await applyFilter(page);

  await expect(resultCount(page)).toHaveText("10 Modelle gefunden");
});

test("hides the results found through referenced models together with another filter", async ({ page }) => {
  await checkbox(page, "INTERLIS 1").uncheck();
  await page.getByLabel("Resultate die sich auf referenzierte Modelle beziehen ausblenden").check();

  await applyFilter(page);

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
  await applyFilter(page);
  await expect(resultCount(page)).toHaveText("5 Modelle gefunden");

  await page.getByRole("button", { name: "Zurücksetzen", exact: true }).click();

  await expect(resultCount(page)).toHaveText("12 Modelle gefunden");
});

test.fixme("keeps the applied filters after a reload (#304)", async ({ page }) => {
  await checkbox(page, "INTERLIS 2.4").uncheck();
  await applyFilter(page);
  await expect(resultCount(page)).toHaveText("5 Modelle gefunden");

  await page.reload();

  await expect(resultCount(page)).toHaveText("5 Modelle gefunden");
});

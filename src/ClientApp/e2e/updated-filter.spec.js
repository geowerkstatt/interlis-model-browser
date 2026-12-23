import { expect, test } from "@playwright/test";
import { model, repositories, repositoryNode } from "./fixtures/searchResult.js";
import { mockApi } from "./support/mockApi.js";
import {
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

const today = "2026-02-01T12:00:00+01:00";

/** A result with one model per entry, [name, date of the last update, schema language]. */
const resultOf = (entries) =>
  repositoryNode(
    repositories.interlis,
    entries.map(([name, published, schemaLanguage = "ili2_4"], index) => ({
      ...model(repositories.interlis, { id: index + 1, name, schemaLanguage, issuer: null, published }),
      publishingDate: published && `${published}T00:00:00Z`,
    })),
  );

// Both periods have a model on their first day and one on the day before it.
const updates = resultOf([
  ["Januar_20", "2026-01-20"],
  ["Vor_30_Tagen", "2026-01-02"],
  ["Vor_31_Tagen", "2026-01-01", "ili2_3"],
  ["Vor_12_Monaten", "2025-02-01", "ili2_3"],
  ["Vor_ueber_12_Monaten", "2025-01-31", "ili2_3"],
  ["Mai_2019", "2019-05-01", "ili1"],
  ["Ohne_Datum_A", null],
  ["Ohne_Datum_B", null, "ili2_3"],
]);

const group = (page) => filterGroup(page, "Zuletzt aktualisiert");
const choices = (page) => group(page).getByRole("radio");
const choice = (page, label) => group(page).getByRole("radio", { name: new RegExp(`^${label}(, \\d+ Modelle?)?$`) });
const dateField = (page, label) => group(page).getByRole("group", { name: label, exact: true });
const undatedHint = (page) => group(page).getByText(/ohne Datum/);
const chips = (page) => page.getByRole("list", { name: "Aktive Filter" }).getByRole("listitem");

async function expectChoices(page, names) {
  await expect(choices(page)).toHaveCount(names.length);
  for (const [index, name] of names.entries()) {
    await expect(choices(page).nth(index)).toHaveAccessibleName(name);
  }
}

/** Types a date into an MUI X date field. Its sections are spinbuttons named in the UI language. */
async function enterDate(field, day, month, year) {
  await field.getByRole("spinbutton", { name: "Tag" }).fill(day);
  await field.getByRole("spinbutton", { name: "Monat" }).fill(month);
  await field.getByRole("spinbutton", { name: "Jahr" }).fill(year);
}

async function clearDate(field) {
  await field.getByRole("spinbutton", { name: "Tag" }).click();
  await field.page().keyboard.press("Control+A");
  await field.page().keyboard.press("Backspace");
}

/** The URLs of the files that hold the date fields, as the page loads them. */
function dateFieldRequests(page) {
  const urls = [];
  page.on("request", (request) => /date-pickers|DateRangeFields/.test(request.url()) && urls.push(request.url()));
  return urls;
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date(today));
  await mockApi(page, { search: () => ({ json: updates }) });
});

test.describe("the choices", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/?query=Wasser");
    await openFilter(page);
  });

  test("offers all models, two periods and a range, each with its number of models", async ({ page }) => {
    await expect(group(page).getByRole("radiogroup", { name: "Zuletzt aktualisiert" })).toBeVisible();
    await expectChoices(page, [
      "Alle, 8 Modelle",
      "Letzte 30 Tage, 2 Modelle",
      "Letzte 12 Monate, 4 Modelle",
      "Zeitraum wählen",
    ]);
    await expect(choice(page, "Alle")).toBeChecked();
    await expect(undatedHint(page)).toHaveCount(0);
  });

  test("filters by the last 30 days, the first of them included", async ({ page }) => {
    await choice(page, "Letzte 30 Tage").check();

    await expect(modelLinks(page)).toHaveText(["Januar_20", "Vor_30_Tagen"]);
    await expect(page).toHaveURL(/\/\?query=Wasser&updated=30d$/);
  });

  test("filters by the last 12 months and tells how many models without a date that hides", async ({ page }) => {
    await choice(page, "Letzte 12 Monate").check();

    await expect(modelLinks(page)).toHaveText(["Januar_20", "Vor_30_Tagen", "Vor_31_Tagen", "Vor_12_Monaten"]);
    await expect(page).toHaveURL(/\/\?query=Wasser&updated=12m$/);
    await expect(undatedHint(page)).toHaveText("2 Modelle ohne Datum sind ausgeblendet.");
    await expect(filterPanel(page).getByRole("button", { name: "Zuletzt aktualisiert, 1 ausgewählt" })).toBeVisible();
    // The numbers stay, as they count what each choice would show.
    await expect(choice(page, "Alle")).toHaveAccessibleName("Alle, 8 Modelle");

    await choice(page, "Alle").check();

    await expect(resultCount(page)).toHaveText("8 Modelle gefunden");
    await expect(page).toHaveURL(/\/\?query=Wasser$/);
    await expect(undatedHint(page)).toHaveCount(0);
  });

  test("shows a period as a chip, which goes back to all models", async ({ page }) => {
    await choice(page, "Letzte 12 Monate").check();
    await expect(chips(page)).toHaveCount(1);

    await removeChip(page, "Aktualisiert Letzte 12 Monate").click();

    await expect(choice(page, "Alle")).toBeChecked();
    await expect(resultCount(page)).toHaveText("8 Modelle gefunden");
    await expect(page).toHaveURL(/\/\?query=Wasser$/);
  });

  test("counts under the filters of the other groups and disables periods without models", async ({ page }) => {
    await filterOption(page, "INTERLIS 1").check();

    await expectChoices(page, [
      "Alle, 1 Modell",
      "Letzte 30 Tage, 0 Modelle",
      "Letzte 12 Monate, 0 Modelle",
      "Zeitraum wählen",
    ]);
    await expect(choice(page, "Letzte 30 Tage")).toBeDisabled();
    await expect(choice(page, "Letzte 12 Monate")).toBeDisabled();
    await expect(choice(page, "Zeitraum wählen")).toBeEnabled();

    await filterOption(page, "INTERLIS 1").uncheck();
    await filterOption(page, "INTERLIS 2.3").check();
    await choice(page, "Letzte 12 Monate").check();

    await expect(modelLinks(page)).toHaveText(["Vor_31_Tagen", "Vor_12_Monaten"]);
    await expect(undatedHint(page)).toHaveText("1 Modell ohne Datum ist ausgeblendet.");
  });

  test("keeps a period in a new search", async ({ page }) => {
    await choice(page, "Letzte 30 Tage").check();
    await searchFor(page, "Boden");

    await expect(page).toHaveURL(/\/\?query=Boden&updated=30d$/);
    await expect(choice(page, "Letzte 30 Tage")).toBeChecked();
    await expect(resultCount(page)).toHaveText("2 Modelle gefunden");
  });

  test("goes back to all models with reset", async ({ page }) => {
    await choice(page, "Letzte 30 Tage").check();
    await filterPanel(page).getByRole("button", { name: "Alle zurücksetzen" }).click();

    await expect(choice(page, "Alle")).toBeChecked();
    await expect(page).toHaveURL(/\/\?query=Wasser$/);
  });
});

test("keeps a way back to all models when the other filters leave none at all", async ({ page }) => {
  await page.goto("/?query=Wasser&updated=12m&schemaLanguage=ili2_2");

  await expect(resultCount(page)).toHaveText("0 Modelle gefunden");
  await expect(choice(page, "Letzte 12 Monate")).toBeChecked();
  await expect(choice(page, "Letzte 12 Monate")).toBeEnabled();
  await choice(page, "Alle").check();

  await expect(page).toHaveURL(/\/\?query=Wasser&schemaLanguage=ili2_2$/);
});

test("reads a period of a shared link from today on", async ({ page }) => {
  await page.goto("/?query=Wasser&updated=30d");
  await expect(modelLinks(page)).toHaveText(["Januar_20", "Vor_30_Tagen"]);

  await page.clock.setFixedTime(new Date("2026-02-02T12:00:00+01:00"));
  await page.reload();

  await expect(modelLinks(page)).toHaveText(["Januar_20"]);
});

test("ignores dates and periods of a link that do not exist", async ({ page }) => {
  await page.goto("/?query=Wasser&updated=7w&updatedFrom=2025-02-31");

  await expect(resultCount(page)).toHaveText("8 Modelle gefunden");
  await expect(choice(page, "Alle")).toBeChecked();
  await expect(chips(page)).toHaveCount(0);
});

test.describe("the range", () => {
  test("filters nothing until it has a date, and a reload goes back to all models", async ({ page }) => {
    await page.goto("/?query=Wasser&updated=12m");
    await openFilter(page);

    await choice(page, "Zeitraum wählen").check();

    await expect(dateField(page, "Von")).toBeVisible();
    await expect(dateField(page, "Bis")).toBeVisible();
    await expect(resultCount(page)).toHaveText("8 Modelle gefunden");
    await expect(page).toHaveURL(/\/\?query=Wasser$/);
    await expect(chips(page)).toHaveCount(0);
    await expect(undatedHint(page)).toHaveCount(0);
    await expect(filterPanel(page).getByRole("button", { name: "Zuletzt aktualisiert", exact: true })).toBeVisible();

    await page.reload();

    await expect(choice(page, "Alle")).toBeChecked();
    await expect(dateField(page, "Von")).toHaveCount(0);
  });

  test("filters by either end or both, both days included", async ({ page }) => {
    await page.goto("/?query=Wasser");
    await openFilter(page);
    await choice(page, "Zeitraum wählen").check();

    await enterDate(dateField(page, "Von"), "31", "01", "2025");

    await expect(resultCount(page)).toHaveText("5 Modelle gefunden");
    await expect(page).toHaveURL(/\/\?query=Wasser&updatedFrom=2025-01-31$/);
    await expect(removeChip(page, "Aktualisiert ab 31.01.2025")).toBeVisible();

    await enterDate(dateField(page, "Bis"), "01", "01", "2026");

    await expect(modelLinks(page)).toHaveText(["Vor_31_Tagen", "Vor_12_Monaten", "Vor_ueber_12_Monaten"]);
    await expect(choice(page, "Zeitraum wählen")).toHaveAccessibleName("Zeitraum wählen, 3 Modelle");
    await expect(undatedHint(page)).toHaveText("2 Modelle ohne Datum sind ausgeblendet.");
    await expect(page).toHaveURL(/\/\?query=Wasser&updatedFrom=2025-01-31&updatedTo=2026-01-01$/);

    await removeChip(page, "Aktualisiert 31.01.2025 bis 01.01.2026").click();

    await expect(choice(page, "Alle")).toBeChecked();
    await expect(dateField(page, "Von")).toHaveCount(0);
  });

  test("shows the dates of links from earlier versions", async ({ page }) => {
    await page.goto("/?query=Wasser&updatedFrom=2025-01-31&updatedTo=2026-01-01");

    await expect(resultCount(page)).toHaveText("3 Modelle gefunden");
    await expect(choice(page, "Zeitraum wählen")).toBeChecked();
    await expect(dateField(page, "Von")).toHaveText(/31\.01\.2025/);
    await expect(dateField(page, "Bis")).toHaveText(/01\.01\.2026/);
  });

  test("stays open with empty fields when its last date is cleared", async ({ page }) => {
    await page.goto("/?query=Wasser&updatedFrom=2025-01-31");
    await expect(resultCount(page)).toHaveText("5 Modelle gefunden");

    await clearDate(dateField(page, "Von"));

    await expect(resultCount(page)).toHaveText("8 Modelle gefunden");
    await expect(page).toHaveURL(/\/\?query=Wasser$/);
    await expect(choice(page, "Zeitraum wählen")).toBeChecked();
    await expect(dateField(page, "Von")).toBeVisible();
  });

  test("explains a range that ends before it starts, and takes the dates in any order", async ({ page }) => {
    const reversed = group(page).getByText("«Von» liegt nach «Bis».");
    await page.goto("/?query=Wasser&updatedFrom=2018-01-01&updatedTo=2019-12-31");
    await expect(modelLinks(page)).toHaveText(["Mai_2019"]);
    await expect(reversed).toHaveCount(0);

    await enterDate(dateField(page, "Von"), "01", "01", "2025");

    await expect(resultCount(page)).toHaveText("0 Modelle gefunden");
    await expect(reversed).toBeVisible();
    await expect(dateField(page, "Von")).toHaveAccessibleDescription("«Von» liegt nach «Bis».");
    await expect(dateField(page, "Bis")).toHaveAccessibleDescription("«Von» liegt nach «Bis».");
    await expect(page).toHaveURL(/updatedFrom=2025-01-01&updatedTo=2019-12-31$/);

    await enterDate(dateField(page, "Bis"), "31", "12", "2025");

    await expect(resultCount(page)).toHaveText("2 Modelle gefunden");
    await expect(reversed).toHaveCount(0);
  });

  test("brings its dates back when it is left and chosen again", async ({ page }) => {
    await page.goto("/?query=Wasser&updatedFrom=2025-01-31");
    await choice(page, "Alle").check();
    await expect(resultCount(page)).toHaveText("8 Modelle gefunden");

    await choice(page, "Zeitraum wählen").check();

    await expect(resultCount(page)).toHaveText("5 Modelle gefunden");
    await expect(dateField(page, "Von")).toHaveText(/31\.01\.2025/);
  });

  test("starts empty again once its period was removed above the results", async ({ page }) => {
    await page.goto("/?query=Wasser&updatedFrom=2025-01-31");
    await choice(page, "Letzte 30 Tage").check();
    await removeChip(page, "Aktualisiert Letzte 30 Tage").click();

    await choice(page, "Zeitraum wählen").check();

    await expect(dateField(page, "Von")).toBeVisible();
    await expect(resultCount(page)).toHaveText("8 Modelle gefunden");
  });

  test("starts empty again once its own chip was removed, also when it was left and chosen before", async ({
    page,
  }) => {
    await page.goto("/?query=Wasser&updatedFrom=2025-01-31");
    await choice(page, "Alle").check();
    await choice(page, "Zeitraum wählen").check();
    await removeChip(page, "Aktualisiert ab 31.01.2025").click();
    await expect(choice(page, "Alle")).toBeChecked();

    await choice(page, "Zeitraum wählen").check();

    await expect(dateField(page, "Von")).toBeVisible();
    await expect(resultCount(page)).toHaveText("8 Modelle gefunden");
    await expect(page).toHaveURL(/\/\?query=Wasser$/);
  });

  // INTERLIS 2.2 leaves no model, so the hint with its own button shows as well.
  for (const [place, resetButton] of [
    ["in the sidebar", (page) => filterPanel(page).getByRole("button", { name: "Alle zurücksetzen" })],
    ["above the results", (page) => chips(page).locator("../..").getByRole("button", { name: "Alle zurücksetzen" })],
    ["in the empty result", (page) => page.getByRole("button", { name: "Alle Filter zurücksetzen" })],
  ]) {
    test(`closes without a date when all filters are reset ${place}`, async ({ page }) => {
      await page.goto("/?query=Wasser&schemaLanguage=ili2_2");
      await choice(page, "Zeitraum wählen").check();

      await resetButton(page).click();

      await expect(resultCount(page)).toHaveText("8 Modelle gefunden");
      await expect(choice(page, "Alle")).toBeChecked();
      await expect(dateField(page, "Von")).toHaveCount(0);
    });

    test(`forgets the dates it was left with when all filters are reset ${place}`, async ({ page }) => {
      await page.goto("/?query=Wasser&schemaLanguage=ili2_2&updatedFrom=2025-01-31");
      await choice(page, "Alle").check();
      await resetButton(page).click();
      await expect(resultCount(page)).toHaveText("8 Modelle gefunden");

      await choice(page, "Zeitraum wählen").check();

      await expect(dateField(page, "Von")).toBeVisible();
      await expect(page).toHaveURL(/\/\?query=Wasser$/);
      await expect(resultCount(page)).toHaveText("8 Modelle gefunden");
    });
  }

  test("offers no days in the calendar that would reverse it", async ({ page }) => {
    await page.goto("/?query=Wasser&updatedFrom=2026-01-15&updatedTo=2026-01-20");

    await dateField(page, "Bis")
      .getByRole("button", { name: /^Datum auswählen/ })
      .click();

    await expect(page.getByRole("gridcell", { name: "14", exact: true })).toBeDisabled();
    await page.getByRole("gridcell", { name: "15", exact: true }).click();
    await expect(page).toHaveURL(/updatedTo=2026-01-15$/);
  });
});

test("works with the arrow keys, past disabled periods, and keeps the focus on the chosen one", async ({ page }) => {
  await page.goto("/?query=Wasser&updatedFrom=2019-01-01&schemaLanguage=ili1");
  await expect(resultCount(page)).toHaveText("1 Modell gefunden");

  await choice(page, "Zeitraum wählen").focus();
  await page.keyboard.press("ArrowUp");

  await expect(choice(page, "Alle")).toBeChecked();
  await expect(choice(page, "Alle")).toBeFocused();
  await expect(page).toHaveURL(/\/\?query=Wasser&schemaLanguage=ili1$/);

  await page.keyboard.press("ArrowDown");

  await expect(choice(page, "Zeitraum wählen")).toBeFocused();
  await expect(page).toHaveURL(/updatedFrom=2019-01-01/);
  await expect(dateField(page, "Von")).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(dateField(page, "Von").getByRole("spinbutton", { name: "Tag" })).toBeFocused();
});

test.describe("loading the date fields", () => {
  test("waits until a range is chosen", async ({ page }) => {
    const requests = dateFieldRequests(page);
    await page.goto("/?query=Wasser");
    await openFilter(page);
    await choice(page, "Letzte 12 Monate").check();
    await expect(resultCount(page)).toHaveText("4 Modelle gefunden");
    expect(requests).toEqual([]);

    await choice(page, "Zeitraum wählen").check();

    await expect(dateField(page, "Von")).toBeVisible();
    expect(requests).not.toEqual([]);
  });

  test("says so when it fails and leaves the rest of the page as it is", async ({ page }) => {
    await page.route(/DateRangeFields/, (route) => route.abort());
    await page.goto("/?query=Wasser");
    await openFilter(page);

    await choice(page, "Zeitraum wählen").check();

    await expect(
      group(page).getByText("Die Datumsfelder konnten nicht geladen werden. Laden Sie die Seite neu."),
    ).toBeVisible();
    await choice(page, "Letzte 30 Tage").check();
    await expect(resultCount(page)).toHaveText("2 Modelle gefunden");
  });
});

test.describe("in French", () => {
  test.use({ locale: "fr" });

  test("names the choices, the fields and their parts in French", async ({ page }) => {
    await page.goto("/?query=Wasser&updatedFrom=2025-01-31");
    const region = page.getByRole("region", { name: /^Dernière mise à jour/ });

    await expect(region.getByRole("radio", { name: "30 derniers jours, 2 modèles" })).toBeVisible();
    await expect(region.getByRole("radio", { name: "Choisir une période, 5 modèles" })).toBeChecked();
    const from = region.getByRole("group", { name: "Du", exact: true });
    await expect(from.getByRole("spinbutton", { name: "Jour" })).toHaveText("31");
    await expect(from.getByRole("button", { name: /^Choisir la date/ })).toBeVisible();
  });
});

test("works in the drawer of a narrow window, calendar included", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?query=Wasser");
  await openFilter(page);

  await choice(page, "Zeitraum wählen").check();
  await dateField(page, "Von")
    .getByRole("button", { name: /^Datum auswählen/ })
    .click();
  await page.getByRole("gridcell", { name: "1", exact: true }).click();

  await expect(page).toHaveURL(/updatedFrom=2026-02-01$/);
  await filterPanel(page).getByRole("button", { name: "0 Modelle anzeigen" }).click();
  await expect(filterButton(page)).toHaveAccessibleName("Filter (1)");
});

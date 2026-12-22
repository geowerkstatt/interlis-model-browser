import { expect, test } from "@playwright/test";
import { mockApi } from "./support/mockApi.js";
import { filterButton, filterOption, filterPanel, resultCount } from "./support/ui.js";

const sidebar = (page) => page.getByRole("complementary", { name: "Filter", exact: true });
const drawer = (page) => page.getByRole("dialog", { name: "Filter", exact: true });
// A group header names how many values the group selects, as in "Schemasprache, 1 ausgewählt".
const groupHeader = (page, title) =>
  filterPanel(page).getByRole("button", { name: new RegExp(`^${title}(, \\d+ ausgewählt)?$`) });
const foldButton = (page) => sidebar(page).getByRole("button", { name: "Filter ausblenden" });

test.beforeEach(async ({ page }) => {
  await mockApi(page);
});

test.describe("on a wide window", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/?query=Wasser");
    await expect(resultCount(page)).toHaveText("12 Modelle gefunden");
  });

  test("shows the filter beside the results, every group open but the referenced models", async ({ page }) => {
    await expect(sidebar(page)).toBeVisible();
    await expect(filterButton(page)).toHaveCount(0);
    const sidebarBox = await sidebar(page).boundingBox();
    const headingBox = await resultCount(page).boundingBox();
    expect(sidebarBox.x + sidebarBox.width).toBeLessThanOrEqual(headingBox.x);

    for (const group of ["Modellablagen", "Herausgeber", "Schemasprache", "Zuletzt aktualisiert"]) {
      await expect(groupHeader(page, group)).toHaveAttribute("aria-expanded", "true");
    }
    await expect(groupHeader(page, "Referenzierte Modelle")).toHaveAttribute("aria-expanded", "false");
  });

  test("collapses and expands a group and keeps it collapsed after a reload", async ({ page }) => {
    const issuers = groupHeader(page, "Herausgeber");
    const issuer = filterOption(page, "https://geo.so.ch");

    await issuers.click();
    await expect(issuers).toHaveAttribute("aria-expanded", "false");
    await expect(issuer).toHaveCount(0);

    await page.reload();
    await expect(groupHeader(page, "Herausgeber")).toHaveAttribute("aria-expanded", "false");

    await groupHeader(page, "Herausgeber").click();
    await expect(groupHeader(page, "Herausgeber")).toHaveAttribute("aria-expanded", "true");
    await expect(issuer).toBeVisible();
  });

  test("opens a collapsed group that a shared link filters", async ({ page }) => {
    await groupHeader(page, "Schemasprache").click();
    await expect(groupHeader(page, "Schemasprache")).toHaveAttribute("aria-expanded", "false");

    await page.goto("/?query=Wasser&schemaLanguage=ili2_4&referencedModels=Units");

    await expect(groupHeader(page, "Schemasprache")).toHaveAttribute("aria-expanded", "true");
    await expect(groupHeader(page, "Referenzierte Modelle")).toHaveAttribute("aria-expanded", "true");
  });

  test("tells in each group header how many values it selects, also when the group is closed", async ({ page }) => {
    const schemaLanguages = groupHeader(page, "Schemasprache");
    await expect(schemaLanguages).toHaveAccessibleName("Schemasprache");

    await filterOption(page, "INTERLIS 2.4").check();
    await filterOption(page, "INTERLIS 1").check();
    await schemaLanguages.click();

    await expect(schemaLanguages).toHaveAttribute("aria-expanded", "false");
    await expect(schemaLanguages).toHaveAccessibleName("Schemasprache, 2 ausgewählt");
    await expect(schemaLanguages).toContainText("2");
  });

  test("names the number of active filters on the button of the folded sidebar", async ({ page }) => {
    await filterOption(page, "INTERLIS 2.4").check();
    await filterOption(page, "Bund").check();

    await foldButton(page).click();

    await expect(filterButton(page)).toHaveAccessibleName("Filter (2)");
  });

  test("folds the sidebar away and back, and keeps it folded after a reload", async ({ page }) => {
    await foldButton(page).click();

    await expect(sidebar(page)).toHaveCount(0);
    await expect(filterButton(page)).toBeFocused();
    await expect(filterButton(page)).toHaveAttribute("aria-expanded", "false");

    await page.reload();
    await expect(resultCount(page)).toHaveText("12 Modelle gefunden");
    await expect(sidebar(page)).toHaveCount(0);

    await filterButton(page).click();
    await expect(sidebar(page)).toBeVisible();
    await expect(filterButton(page)).toHaveCount(0);
  });

  test("resets every filter from the sidebar's header", async ({ page }) => {
    const reset = sidebar(page).getByRole("button", { name: "Alle zurücksetzen" });
    await expect(reset).toHaveCount(0);

    await filterOption(page, "INTERLIS 2.4").check();
    await expect(resultCount(page)).toHaveText("7 Modelle gefunden");
    await reset.click();

    await expect(resultCount(page)).toHaveText("12 Modelle gefunden");
    await expect(page).toHaveURL(/\/\?query=Wasser$/);
    // The button goes away with the last filter, so the sidebar's title takes the focus.
    await expect(sidebar(page).getByRole("heading", { name: "Filter" })).toBeFocused();
  });

  test("keeps the sidebar below the search band while the results scroll, and scrolls it on its own", async ({
    page,
  }) => {
    await page.evaluate(() => window.scrollTo(0, 1200));

    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    // 104 px: the stuck search band, 96 px high, and 8 px.
    await expect.poll(async () => (await sidebar(page).boundingBox()).y).toBe(104);
    await expect
      .poll(() => sidebar(page).evaluate((element) => element.scrollHeight > element.clientHeight))
      .toBe(true);
  });
});

test("lets the sidebar scroll away with the page in windows lower than 500 px", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 480 });
  await page.goto("/?query=Wasser");
  await expect(resultCount(page)).toHaveText("12 Modelle gefunden");

  await page.evaluate(() => window.scrollTo(0, 1200));

  await expect.poll(async () => (await sidebar(page).boundingBox()).y).toBeLessThan(0);
});

test.describe("on a narrow window", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/?query=Wasser");
    await expect(resultCount(page)).toHaveText("12 Modelle gefunden");
  });

  test("opens the filter as a drawer and closes it with the button that names the result", async ({ page }) => {
    await expect(sidebar(page)).toHaveCount(0);

    await filterButton(page).click();

    await expect(drawer(page)).toBeVisible();
    expect(await drawer(page).evaluate((element) => element.contains(document.activeElement))).toBe(true);
    // The page behind the modal drawer is hidden from screen readers, so its button tells the new number of models.
    await filterOption(drawer(page), "INTERLIS 2.4").check();

    await drawer(page).getByRole("button", { name: "7 Modelle anzeigen" }).click();

    await expect(drawer(page)).toHaveCount(0);
    await expect(filterButton(page)).toBeFocused();
    await expect(resultCount(page)).toHaveText("7 Modelle gefunden");
  });

  test("closes the drawer with Escape and with its close button", async ({ page }) => {
    await filterButton(page).click();
    await expect(drawer(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(drawer(page)).toHaveCount(0);
    await expect(filterButton(page)).toBeFocused();

    await filterButton(page).click();
    await drawer(page).getByRole("button", { name: "Schliessen" }).click();
    await expect(drawer(page)).toHaveCount(0);
    await expect(filterButton(page)).toBeFocused();
  });

  test("resets every filter from the drawer's footer", async ({ page }) => {
    await filterButton(page).click();
    const reset = drawer(page).getByRole("button", { name: "Zurücksetzen", exact: true });
    await expect(reset).toBeDisabled();

    await filterOption(drawer(page), "INTERLIS 2.4").check();
    await reset.click();

    await expect(drawer(page).getByRole("button", { name: "12 Modelle anzeigen" })).toBeVisible();
    await expect(page).toHaveURL(/\/\?query=Wasser$/);
    await expect(drawer(page).getByRole("heading", { name: "Filter" })).toBeFocused();
  });
});

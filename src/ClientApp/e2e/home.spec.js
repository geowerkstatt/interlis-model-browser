import { expect, test } from "@playwright/test";
import { mockApi } from "./support/mockApi.js";
import { homeTitle, resultCount, searchFor, searchInput } from "./support/ui.js";

const examples = (page) => page.getByRole("group", { name: "Beispiele" });

test("shows the home page without a search", async ({ page }) => {
  await mockApi(page);

  await page.goto("/");

  await expect(homeTitle(page)).toBeVisible();
  await expect(examples(page).getByRole("button")).toHaveText([
    "Bodenbedeckung",
    "GeometryCHLV95_V2",
    "NappesSouterraines",
    "Piani_trasporti_v1_0",
  ]);
  await expect(searchInput(page)).toHaveAttribute("placeholder", "Nach INTERLIS Modellen suchen");
});

test("hides the home page for a search", async ({ page }) => {
  await mockApi(page);

  await page.goto("/?query=Wasser");

  await expect(resultCount(page)).toHaveText("12 Modelle gefunden");
  await expect(homeTitle(page)).toHaveCount(0);
  await expect(examples(page)).toHaveCount(0);
});

test("hides the home page for a search of all models", async ({ page }) => {
  await mockApi(page);

  await page.goto("/?query=");

  await expect(resultCount(page)).toBeVisible();
  await expect(homeTitle(page)).toHaveCount(0);
});

test("searches for an example", async ({ page }) => {
  const requests = await mockApi(page);
  await page.goto("/");

  await examples(page).getByRole("button", { name: "GeometryCHLV95_V2" }).click();

  await expect(page).toHaveURL(/\/\?query=GeometryCHLV95_V2$/);
  await expect(resultCount(page)).toBeVisible();
  expect(requests.search.at(-1).get("query")).toBe("GeometryCHLV95_V2");
  await expect(searchInput(page)).toHaveValue("GeometryCHLV95_V2");
  await expect(searchInput(page)).toBeFocused();
  await expect(homeTitle(page)).toHaveCount(0);
});

test("shows the home page again when the search is reset", async ({ page }) => {
  await mockApi(page);
  await page.goto("/");
  await searchFor(page, "Wasser");
  await expect(resultCount(page)).toBeVisible();

  await page.getByRole("button", { name: "Suche zurücksetzen" }).click();

  await expect(homeTitle(page)).toBeVisible();
  await expect(examples(page)).toBeVisible();
  await expect(searchInput(page)).toBeFocused();
});

test("leads back to the home page from a failed search of all models", async ({ page }) => {
  await mockApi(page, { search: () => ({ status: 500 }) });
  await page.goto("/?query=");
  await expect(resultCount(page)).toHaveText("0 Modelle gefunden");

  await page.getByRole("button", { name: "Suche zurücksetzen" }).click();

  await expect(homeTitle(page)).toBeVisible();
  await expect(page).not.toHaveURL(/query=/);
});

test("offers the reset button on the home page only for typed text", async ({ page }) => {
  await mockApi(page);
  await page.goto("/");
  const resetButton = page.getByRole("button", { name: "Suche zurücksetzen" });
  await expect(resetButton).toHaveCount(0);

  await searchInput(page).fill("Wa");

  await expect(resetButton).toBeVisible();
});

// The search animation moves and widens the field, so the page must not swap it for another one.
test("keeps the same search field when the search starts", async ({ page }) => {
  await mockApi(page);
  await page.goto("/");
  const field = await searchInput(page).elementHandle();

  await searchFor(page, "Wasser");

  await expect(resultCount(page)).toBeVisible();
  expect(await field.evaluate((input) => input.isConnected)).toBe(true);
});

test("marks the typed text in the suggested names", async ({ page }) => {
  await mockApi(page, { suggest: () => ({ json: ["Wasserbau_V2"] }) });
  await page.goto("/");

  await searchInput(page).pressSequentially("BAU");

  await expect(page.getByRole("option", { name: "Wasserbau_V2" }).locator("mark")).toHaveText("bau");
});

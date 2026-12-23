import { expect, test } from "@playwright/test";
import { mockApi } from "./support/mockApi.js";
import { clearButton, homeLink, homeTitle, resultCount, searchFor, searchInput } from "./support/ui.js";

const examples = (page) => page.getByRole("group", { name: "Beispiele" });
const allModelsButton = (page) => page.getByRole("button", { name: "Alle Modelle anzeigen" });

test("shows the home page without a search", async ({ page }) => {
  await mockApi(page);

  await page.goto("/");

  await expect(homeTitle(page)).toBeVisible();
  await expect(examples(page).getByRole("button")).toHaveText([
    "Bodenbedeckung",
    "NappesSouterraines",
    "Piani_trasporti_v1_0",
  ]);
  await expect(allModelsButton(page)).toBeVisible();
  await expect(searchInput(page)).toHaveAttribute("placeholder", "Nach INTERLIS-Modellen suchen");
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

  await examples(page).getByRole("button", { name: "NappesSouterraines" }).click();

  await expect(page).toHaveURL(/\/\?query=NappesSouterraines$/);
  await expect(resultCount(page)).toBeVisible();
  expect(requests.search.at(-1).get("query")).toBe("NappesSouterraines");
  await expect(searchInput(page)).toHaveValue("NappesSouterraines");
  await expect(searchInput(page)).toBeFocused();
  await expect(homeTitle(page)).toHaveCount(0);
});

test("lists all models with the button under the examples", async ({ page }) => {
  const requests = await mockApi(page);
  await page.goto("/");

  await allModelsButton(page).click();

  await expect(page).toHaveURL(/\/\?query=$/);
  await expect(resultCount(page)).toBeVisible();
  expect(requests.search.at(-1).get("query")).toBe("");
  await expect(searchInput(page)).toHaveValue("");
  await expect(searchInput(page)).toBeFocused();
  await expect(homeTitle(page)).toHaveCount(0);
});

test("shows the home page again through the app name", async ({ page }) => {
  await mockApi(page);
  await page.goto("/");
  await searchFor(page, "Wasser");
  await expect(resultCount(page)).toBeVisible();

  await homeLink(page).click();

  await expect(homeTitle(page)).toBeVisible();
  await expect(examples(page)).toBeVisible();
  await expect(searchInput(page)).toHaveValue("");
  await expect(page).not.toHaveURL(/query=/);
});

test("leads back to the home page from a failed search of all models", async ({ page }) => {
  await mockApi(page, { search: () => ({ status: 500 }) });
  await page.goto("/?query=");
  await expect(page.getByRole("heading", { level: 1, name: "Suche fehlgeschlagen" })).toBeVisible();

  await homeLink(page).click();

  await expect(homeTitle(page)).toBeVisible();
  await expect(page).not.toHaveURL(/query=/);
});

test("keeps the fixed filters and the view of an embedded link on the way home", async ({ page }) => {
  await mockApi(page);

  await page.goto("/?query=Wasser&repositoryNames=interlis.ch&hideFilter=true&view=table&page=2");

  await expect(homeLink(page)).toHaveAttribute("href", "/?repositoryNames=interlis.ch&hideFilter=true&view=table");
});

test("leaves the page as it is when the app name opens in a new tab", async ({ page, context }) => {
  await mockApi(page);
  await page.goto("/?query=Wasser");
  await expect(resultCount(page)).toBeVisible();
  await searchInput(page).fill("Wasserbau");

  for (const newTabClick of [{ modifiers: ["ControlOrMeta"] }, { button: "middle" }]) {
    const newTab = context.waitForEvent("page");
    await homeLink(page).click(newTabClick);
    await (await newTab).close();

    await expect(page).toHaveURL(/\/\?query=Wasser$/);
    await expect(searchInput(page)).toHaveValue("Wasserbau");
    await expect(resultCount(page)).toBeVisible();
  }
});

test("clears the typed text when the app name is clicked on the home page", async ({ page }) => {
  await mockApi(page);
  await page.goto("/");
  await searchInput(page).fill("Wa");

  await homeLink(page).click();

  await expect(searchInput(page)).toHaveValue("");
  await expect(homeTitle(page)).toBeVisible();
});

test("offers the clear button only while the field has text", async ({ page }) => {
  await mockApi(page);
  await page.goto("/");
  await expect(clearButton(page)).toHaveCount(0);

  await searchInput(page).fill("Wa");
  await expect(clearButton(page)).toBeVisible();

  // A search of all models leaves the field empty, so there is nothing to clear.
  await page.goto("/?query=");
  await expect(resultCount(page)).toBeVisible();
  await expect(clearButton(page)).toHaveCount(0);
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

  const match = page.getByRole("option", { name: "Wasserbau_V2" }).locator("mark");
  await expect(match).toHaveText("bau");
  // The navy of the match is too close to the text color to stand out on its own, so a light blue box sets it apart.
  await expect(match).toHaveCSS("background-color", "rgb(201, 218, 238)");
});

test("marks the typed text in the suggested names regardless of accents, as the search finds them", async ({
  page,
}) => {
  await mockApi(page, { suggest: () => ({ json: ["Wasserbau_V2"] }) });
  await page.goto("/");

  await searchInput(page).pressSequentially("wässer");

  await expect(page.getByRole("option", { name: "Wasserbau_V2" }).locator("mark")).toHaveText("Wasser");
});

test("shows all ten suggested names without a scrollbar", async ({ page }) => {
  const names = Array.from({ length: 10 }, (_, index) => `Wasser_V${index + 1}`);
  await mockApi(page, { suggest: () => ({ json: names }) });
  await page.goto("/");

  await searchInput(page).pressSequentially("Wasser");

  const suggestions = page.getByRole("listbox");
  await expect(suggestions.getByRole("option")).toHaveText(names);
  expect(await suggestions.evaluate((list) => list.scrollHeight <= list.clientHeight)).toBe(true);
});

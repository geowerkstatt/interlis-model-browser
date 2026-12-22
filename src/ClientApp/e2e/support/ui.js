import { expect } from "@playwright/test";

/** The search field, an MUI Autocomplete. */
export const searchInput = (page) => page.getByRole("combobox", { name: "Nach INTERLIS-Modellen suchen" });

/** The button that submits the search; its accessible name is its translated text, "Suchen" in German. */
export const searchButton = (page) => page.getByRole("search").locator('button[type="submit"]');

/** The button inside the search field that clears the typed text. */
export const clearButton = (page) => page.getByRole("button", { name: "Eingabe löschen" });

/** The app name on the app bar, a link to the home page. */
export const homeLink = (page) => page.getByRole("banner").getByRole("link", { name: "INTERLIS Model Browser" });

/** The heading of the home page, which shows while no search is made. */
export const homeTitle = (page) => page.getByRole("heading", { level: 1, name: "INTERLIS-Modelle finden" });

/** Types the text into the search field and presses Enter. */
export async function searchFor(page, text) {
  await searchInput(page).fill(text);
  await searchInput(page).press("Enter");
}

/** The heading with the number of listed models, for example "12 Modelle gefunden". */
export const resultCount = (page) => page.getByRole("heading", { name: /gefunden$/ });

/** The status region through which the page tells screen readers about the results, for example "12 Modelle gefunden". */
export const announcement = (page) => page.getByRole("status");

/** The links to the detail pages of the listed models, in the order the list shows them. */
export const modelLinks = (page) => page.getByRole("link").and(page.locator('[href*="/detail/"]'));

/** The cards of the result list: items headed by their model name. */
export const resultCards = (page) =>
  page.getByRole("listitem").filter({ has: page.getByRole("heading", { level: 2 }) });

/**
 * The button that shows the filter: the folded sidebar on wide windows, the drawer on narrow ones. With active filters
 * it names their number, as in "Filter (2)".
 */
export const filterButton = (page) => page.getByRole("button", { name: /^Filter( \(\d+\))?$/ });

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * The checkbox of a filter option by its label. Its accessible name adds the number of models, as in
 * "INTERLIS 2.4, 7 Modelle"; give `count` to match that number too.
 */
export const filterOption = (page, label, count) =>
  page.getByRole("checkbox", {
    name: new RegExp(`^${escapeRegExp(label)}, ${count ?? "\\d+"} Modelle?$`),
  });

/** The filter: the sidebar beside the results on wide windows, a drawer on narrow ones, both named by their title. */
export const filterPanel = (page) =>
  page
    .getByRole("complementary", { name: "Filter", exact: true })
    .or(page.getByRole("dialog", { name: "Filter", exact: true }));

/** Shows the filter once the results are there: wide windows show the sidebar already, narrow ones open the drawer. */
export async function openFilter(page) {
  await expect(resultCount(page)).toBeVisible();
  if (await filterButton(page).isVisible()) {
    await filterButton(page).click();
  }
  await expect(filterPanel(page)).toBeVisible();
}

/** The group of the filter with this title; its name may add the number of selected values. */
export const filterGroup = (page, title) => filterPanel(page).getByRole("region", { name: new RegExp(`^${title}`) });

/** Expects the checkboxes of the filter group to have these accessible names, in this order. */
export async function expectOptions(page, title, names) {
  const options = filterGroup(page, title).getByRole("checkbox");
  await expect(options).toHaveCount(names.length);
  for (const [index, name] of names.entries()) {
    await expect(options.nth(index)).toHaveAccessibleName(name);
  }
}

/** The button of the chip above the results that removes the filter, named by its group and value. */
export const removeChip = (page, name) => page.getByRole("button", { name: `Filter entfernen: ${name}`, exact: true });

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

/** The button that opens and closes the filter panel. */
export const filterButton = (page) => page.getByRole("button", { name: "Filter", exact: true });

/** The filter panel, a region named by its title. */
export const filterPanel = (page) => page.getByRole("region", { name: "Filter", exact: true });

export const openFilter = (page) => filterButton(page).click();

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

/** The links to the detail pages of the listed models, in the order the list shows them. */
export const modelLinks = (page) => page.getByRole("link").and(page.locator('[href*="/detail/"]'));

export const openFilter = (page) => page.getByRole("button", { name: "Filter", exact: true }).click();

/** The search field, an MUI Autocomplete. */
export const searchInput = (page) => page.getByRole("combobox", { name: "Nach INTERLIS Modellen suchen" });

/**
 * Types the text into the search field and presses Enter. One Enter can send two search requests
 * (Autocomplete selection and form submit), so specs check the last recorded request.
 */
export async function searchFor(page, text) {
  await searchInput(page).fill(text);
  await searchInput(page).press("Enter");
}

/** The heading with the number of listed models, for example "12 Modelle gefunden". */
export const resultCount = (page) => page.getByRole("heading", { name: /gefunden$/ });

/** The links to the detail pages of the listed models, in the order the list shows them. */
export const modelLinks = (page) => page.getByRole("link").and(page.locator('[href*="/detail/"]'));

export const openFilter = (page) => page.getByRole("button", { name: "Filter", exact: true }).click();

export const applyFilter = (page) => page.getByRole("button", { name: "Filter anwenden" }).click();

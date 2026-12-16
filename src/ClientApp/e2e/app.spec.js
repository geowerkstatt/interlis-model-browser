import { expect, test } from "@playwright/test";
import { mockApi } from "./support/mockApi.js";

test("shows the application version", async ({ page }) => {
  await mockApi(page, { version: () => ({ body: "457.31.0.4651", contentType: "text/plain" }) });

  await page.goto("/");

  await expect(page.getByText("Version: 457.31.0.4651")).toBeVisible();
});

const searchButtonTexts = [
  { locale: "de", text: "Suchen" },
  { locale: "fr", text: "Recherche" },
  { locale: "it", text: "Cerca" },
];

for (const { locale, text } of searchButtonTexts) {
  test.describe(`with the browser language "${locale}"`, () => {
    test.use({ locale });

    test("shows the UI in that language", async ({ page }) => {
      await mockApi(page);

      await page.goto("/");

      // The button's accessible name is its untranslated aria-label "search"; its visible text is translated.
      await expect(page.getByRole("button", { name: "search" })).toHaveText(text);
    });
  });
}

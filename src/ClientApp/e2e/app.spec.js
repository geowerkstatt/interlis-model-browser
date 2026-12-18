import { expect, test } from "@playwright/test";
import { mockApi } from "./support/mockApi.js";

test("shows the application version", async ({ page }) => {
  await mockApi(page, { version: () => ({ body: "457.31.0.4651", contentType: "text/plain" }) });

  await page.goto("/");

  await expect(page.getByText("Version: 457.31.0.4651")).toBeVisible();
});

const searchButtonTexts = [
  { locale: "de", text: "Suchen" },
  { locale: "fr", text: "Rechercher" },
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
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
    });
  });
}

test.describe('with the unsupported browser language "en"', () => {
  test.use({ locale: "en" });

  test("shows the UI in German", async ({ page }) => {
    await mockApi(page);

    await page.goto("/");

    await expect(page.getByRole("button", { name: "search" })).toHaveText("Suchen");
    await expect(page.locator("html")).toHaveAttribute("lang", "de");
  });
});

test.describe('with the Swiss browser language "fr-CH"', () => {
  test.use({ locale: "fr-CH" });

  // src/index.jsx switches to German whenever i18next.language is not exactly "de", "fr" or "it".
  test.fixme("shows the UI in French", async ({ page }) => {
    await mockApi(page);

    await page.goto("/");

    await expect(page.getByRole("button", { name: "search" })).toHaveText("Rechercher");
  });
});

test("switches the UI language with the language menu", async ({ page }) => {
  await mockApi(page);
  await page.goto("/");

  await page.getByRole("combobox").filter({ hasText: "DE" }).click();
  await page.getByRole("option", { name: "FR" }).click();

  await expect(page.getByRole("button", { name: "search" })).toHaveText("Rechercher");
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
});

test("opens and closes the Impressum", async ({ page }) => {
  await mockApi(page);
  await page.goto("/");

  await page.getByRole("button", { name: /Impressum/ }).click();
  const impressum = page.getByRole("dialog", { name: /Impressum/ });
  await expect(impressum).toBeVisible();
  await impressum.getByRole("button", { name: "Schliessen" }).click();

  await expect(impressum).toBeHidden();
});

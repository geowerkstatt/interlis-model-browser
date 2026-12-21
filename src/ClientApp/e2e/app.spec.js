import { expect, test } from "@playwright/test";
import { mockApi } from "./support/mockApi.js";
import { searchButton } from "./support/ui.js";

test("shows the application version without the commit it was built from", async ({ page }) => {
  const commit = "c0f82fb87c5138388472f631301d40919df36d38";
  await mockApi(page, { version: () => ({ body: `457.31.0.4651+${commit}`, contentType: "text/plain" }) });

  await page.goto("/");

  await expect(page.getByText("Version 457.31.0.4651", { exact: true })).toBeVisible();
  await expect(page.getByText(commit)).toHaveCount(0);
});

// Phones show "INTERLIS" or the logo alone; screen readers still get the whole name.
for (const width of [320, 400]) {
  test(`names the app to screen readers in a ${width} px wide window`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await mockApi(page);

    await page.goto("/");

    await expect(page.getByRole("banner")).toMatchAriaSnapshot(`
      - banner:
        - link "INTERLIS Model Browser"
    `);
  });
}

const uiTexts = [
  { locale: "de", search: "Suchen", title: "INTERLIS-Modelle finden" },
  { locale: "fr", search: "Rechercher", title: "Trouver des modèles INTERLIS" },
  { locale: "it", search: "Cerca", title: "Trovare modelli INTERLIS" },
];

for (const { locale, search, title } of uiTexts) {
  test.describe(`with the browser language "${locale}"`, () => {
    test.use({ locale });

    test("shows the UI in that language", async ({ page }) => {
      await mockApi(page);

      await page.goto("/");

      await expect(searchButton(page)).toHaveAccessibleName(search);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
    });
  });
}

test.describe('with the unsupported browser language "en"', () => {
  test.use({ locale: "en" });

  test("shows the UI in German", async ({ page }) => {
    await mockApi(page);

    await page.goto("/");

    await expect(searchButton(page)).toHaveAccessibleName("Suchen");
    await expect(page.locator("html")).toHaveAttribute("lang", "de");
  });
});

test.describe('with the Swiss browser language "fr-CH"', () => {
  test.use({ locale: "fr-CH" });

  // src/index.jsx switches to German whenever i18next.language is not exactly "de", "fr" or "it".
  test.fixme("shows the UI in French", async ({ page }) => {
    await mockApi(page);

    await page.goto("/");

    await expect(searchButton(page)).toHaveAccessibleName("Rechercher");
  });
});

test("switches the UI language with the language menu", async ({ page }) => {
  await mockApi(page);
  await page.goto("/");

  await page.getByRole("combobox").filter({ hasText: "DE" }).click();
  await page.getByRole("option", { name: "FR" }).click();

  await expect(searchButton(page)).toHaveAccessibleName("Rechercher");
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

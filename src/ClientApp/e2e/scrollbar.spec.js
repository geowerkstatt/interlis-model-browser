import { expect, test } from "@playwright/test";
import { mockApi } from "./support/mockApi.js";
import { resultCount } from "./support/ui.js";

// Playwright hides scrollbars in headless Chromium, and hidden scrollbars take no room that a page could lose.
test.use({ launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] } });

const horizontalEdges = (page) =>
  page.evaluate(() =>
    ["header", "main"].map((selector) => {
      const { left, right } = document.querySelector(selector).getBoundingClientRect();
      return { selector, left, right };
    }),
  );

test("keeps the results page in place while the language menu is open", async ({ page }) => {
  await mockApi(page);
  await page.goto("/?query=Wasser");
  await expect(resultCount(page)).toBeVisible();
  expect(await page.evaluate(() => window.innerWidth - document.documentElement.clientWidth)).toBeGreaterThan(0);
  const edges = await horizontalEdges(page);

  await page.getByRole("combobox", { name: "Sprache" }).click();
  await expect(page.getByRole("listbox")).toBeVisible();
  expect(await horizontalEdges(page)).toEqual(edges);

  await page.keyboard.press("Escape");
  await expect(page.getByRole("listbox")).toHaveCount(0);
  expect(await horizontalEdges(page)).toEqual(edges);
});

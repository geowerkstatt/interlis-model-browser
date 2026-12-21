import { expect, test } from "@playwright/test";
import { md5Of, searchResult } from "./fixtures/searchResult.js";
import { mockApi } from "./support/mockApi.js";
import { homeLink, homeTitle, modelLinks, resultCount, searchInput } from "./support/ui.js";

// The page is 1280 x 720 unless a test says otherwise: the app bar is 64 px tall, and the search band, once it sticks,
// holds the 64 px field with 16 px above and below it (12 px on phones).

/** The band around the search field on the results page. */
const searchBand = (page) => page.locator("[data-sticky-search]");

const rect = (locator) => locator.evaluate((element) => element.getBoundingClientRect().toJSON());

const scrollTo = (page, y) => page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), y);

const scrollY = (page) => page.evaluate(() => window.scrollY);

const rootStyle = (page) =>
  page.evaluate(() => {
    const { scrollbarGutter, scrollPaddingTop } = getComputedStyle(document.documentElement);
    return { scrollbarGutter, scrollPaddingTop };
  });

/** The search result with 40 models instead of 12, so the list and the table of 25 rows have full second pages. */
function manyModels() {
  const copies = Array.from({ length: 28 }, (_, index) => {
    const id = 100 + index;
    const name = `Kopie_${String(index).padStart(2, "0")}`;
    return { ...searchResult.models[0], id, mD5: md5Of(id), name, file: `${name}.ili` };
  });
  return { ...searchResult, models: [...searchResult.models, ...copies] };
}

test("keeps the search field at the top of the window while the results scroll under it", async ({ page }) => {
  await mockApi(page);
  await page.goto("/?query=Wasser");
  await expect(resultCount(page)).toHaveText("12 Modelle gefunden");

  // At rest the field sits 32 px below the app bar, and the band shows nothing of its own.
  expect((await rect(page.getByRole("search"))).top).toBe(96);
  await expect(searchBand(page)).not.toHaveAttribute("data-stuck");

  await scrollTo(page, 600);

  await expect(searchBand(page)).toHaveAttribute("data-stuck");
  expect((await rect(searchBand(page))).top).toBe(0);
  expect((await rect(page.getByRole("search"))).top).toBe(16);
  expect((await rect(searchBand(page))).height).toBe(96);
  // The app bar and the footer stay in the page and scroll with it.
  expect((await rect(page.getByRole("banner"))).bottom).toBeLessThan(0);
  expect((await rect(page.getByRole("contentinfo"))).top).toBeGreaterThan(720);
  // The band covers what scrolls under it across the whole window, without widening the page.
  await expect(searchBand(page)).not.toHaveCSS("border-image-source", "none");
  // The main landmark spans the window without the room kept for the scrollbar, which the test browser hides.
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - document.querySelector("main").getBoundingClientRect().width,
    ),
  ).toBe(0);

  await scrollTo(page, 0);
  await expect(searchBand(page)).not.toHaveAttribute("data-stuck");
  await expect(searchBand(page)).toHaveCSS("border-image-source", "none");
});

test("keeps the search field at the top on a phone, 12 px from the edge", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await mockApi(page);
  await page.goto("/?query=Wasser");
  await expect(resultCount(page)).toBeVisible();
  // 32 px below the 56 px app bar.
  expect((await rect(page.getByRole("search"))).top).toBe(88);

  await scrollTo(page, 800);

  await expect(searchBand(page)).toHaveAttribute("data-stuck");
  expect((await rect(page.getByRole("search"))).top).toBe(12);
  expect((await rect(searchBand(page))).height).toBe(88);
});

test("lets the search field scroll away in windows less than 500 px tall", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 499 });
  await mockApi(page);
  await page.goto("/?query=Wasser");
  await expect(resultCount(page)).toBeVisible();

  await scrollTo(page, 600);

  expect((await rect(page.getByRole("search"))).bottom).toBeLessThan(0);
  await expect(searchBand(page)).toHaveCSS("border-image-source", "none");
  await expect(resultCount(page)).toHaveCSS("scroll-margin-top", "0px");

  await page.setViewportSize({ width: 1280, height: 500 });
  await expect.poll(async () => (await rect(page.getByRole("search"))).top).toBe(16);
});

test("sticks nothing on the home page and the detail page", async ({ page }) => {
  await mockApi(page);
  await page.goto("/");
  await expect(homeTitle(page)).toBeVisible();
  await expect(searchBand(page)).toHaveCount(0);
  expect(await rootStyle(page)).toEqual({ scrollbarGutter: "auto", scrollPaddingTop: "auto" });

  await page.goto(`/detail/${md5Of(1)}/Wasser?query=Wasser`);
  await expect(page.getByRole("heading", { name: "Wasser" })).toBeVisible();
  await expect(searchBand(page)).toHaveCount(0);
  expect(await rootStyle(page)).toEqual({ scrollbarGutter: "auto", scrollPaddingTop: "auto" });
});

test("keeps room for the scrollbar on the results page and scrolls results into view below the band", async ({
  page,
}) => {
  await mockApi(page);
  await page.goto("/?query=Wasser");
  await expect(resultCount(page)).toBeVisible();

  // The stuck band is 96 px tall; results scrolled into view stop 8 px below it. The band itself is never covered, so
  // the page has no scroll padding.
  expect(await rootStyle(page)).toEqual({ scrollbarGutter: "stable", scrollPaddingTop: "auto" });
  await expect(resultCount(page)).toHaveCSS("scroll-margin-top", "104px");
  await expect(modelLinks(page).first()).toHaveCSS("scroll-margin-top", "104px");
});

test("never hides the keyboard focus under the band when tabbing back through the results", async ({ page }) => {
  await mockApi(page);
  await page.goto("/?query=Wasser");
  await expect(resultCount(page)).toBeVisible();
  await page.getByRole("navigation").getByRole("button", { name: "Gehe zu Seite 2" }).focus();
  await expect(searchBand(page)).toHaveAttribute("data-stuck");

  let steps = 0;
  let scrolledTo = await scrollY(page);
  while (!(await searchBand(page).evaluate((band) => band.contains(document.activeElement)))) {
    const bandBottom = (await rect(searchBand(page))).bottom;
    const focused = await page.evaluate(() => document.activeElement.getBoundingClientRect().toJSON());
    expect(focused.top).toBeGreaterThanOrEqual(bandBottom);
    scrolledTo = await scrollY(page);
    await page.keyboard.press("Shift+Tab");
    steps += 1;
    expect(steps).toBeLessThan(60);
  }
  expect(steps).toBeGreaterThan(10);
  // The band is in view wherever the page is, so focus entering it leaves the page where it is.
  expect(await scrollY(page)).toBe(scrolledTo);
});

test("keeps the page where it is while typing into the stuck field", async ({ page }) => {
  await mockApi(page, { suggest: () => ({ json: ["Wasser", "Wasserbau"] }) });
  await page.goto("/?query=Wasser");
  await expect(resultCount(page)).toBeVisible();
  await scrollTo(page, 600);
  await searchInput(page).evaluate((input) => {
    input.focus({ preventScroll: true });
    input.setSelectionRange(input.value.length, input.value.length);
  });

  for (const key of "bau") {
    await page.keyboard.type(key);
    await expect(searchInput(page)).toHaveValue(new RegExp(`${key}$`));
    expect(await scrollY(page)).toBe(600);
  }
  await expect(searchBand(page)).toHaveAttribute("data-stuck");
});

test("starts a new search from the stuck field at the top of the page", async ({ page }) => {
  const requests = await mockApi(page);
  await page.goto("/?query=Wasser");
  await expect(resultCount(page)).toBeVisible();
  await scrollTo(page, 600);
  await expect(searchBand(page)).toHaveAttribute("data-stuck");

  await searchInput(page).fill("Boden");
  await searchInput(page).press("Enter");

  await expect(page).toHaveURL(/\?query=Boden$/);
  await expect.poll(() => requests.search.map((params) => params.get("query"))).toContain("Boden");
  expect(await scrollY(page)).toBe(0);
  await expect(searchBand(page)).not.toHaveAttribute("data-stuck");
  await expect(searchInput(page)).toBeFocused();
});

test("shows another page of the list from its heading, below the band, with the focus on it", async ({ page }) => {
  // Page 2 of 40 models is a full page, long enough to scroll the heading up to the band.
  await mockApi(page, { search: () => ({ json: manyModels() }) });
  await page.goto("/?query=Wasser");
  await expect(resultCount(page)).toHaveText("40 Modelle gefunden");

  await page.getByRole("navigation").getByRole("button", { name: "Gehe zu Seite 2" }).click();

  await expect(page).toHaveURL(/page=2/);
  await expect(resultCount(page)).toBeFocused();
  expect((await rect(resultCount(page))).top).toBe(104);
  await expect(searchBand(page)).toHaveAttribute("data-stuck");
});

test("shows another page of the table from the results heading, with the focus on it", async ({ page }) => {
  await mockApi(page, { search: () => ({ json: manyModels() }) });
  await page.goto("/?query=Wasser&view=table&pageSize=25");
  await expect(resultCount(page)).toHaveText("40 Modelle gefunden");
  await expect(page.getByRole("grid")).toHaveAttribute("aria-rowcount", "41");

  await page.getByRole("button", { name: "Zur nächsten Seite" }).click();

  await expect(page).toHaveURL(/page=2/);
  await expect(resultCount(page)).toBeFocused();
  expect((await rect(resultCount(page))).top).toBe(104);
});

test("sticks the band to the iframe of an embedded app, not to the page around it", async ({ page, baseURL }) => {
  await mockApi(page);
  // A host page taller than the window with the app embedded in it, as the embed dialog writes the tag.
  await page.setContent(
    `<div style="height: 400px"></div><iframe src="${baseURL}/?query=Wasser" width="900" height="600"></iframe>` +
      '<div style="height: 2000px"></div>',
  );
  const app = page.frameLocator("iframe");
  await expect(resultCount(app)).toBeVisible();

  // The host page scrolls the iframe half out of the window; the app's own page has not scrolled. Two frames later the
  // app would have heard of the change.
  await scrollTo(page, 700);
  await app
    .locator("body")
    .evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  await expect(app.locator("[data-sticky-search]")).not.toHaveAttribute("data-stuck");

  // Scrolling the app's own page sticks the band at the top of the iframe.
  await app.locator("body").evaluate(() => window.scrollTo({ top: 600, behavior: "instant" }));
  await expect(app.locator("[data-sticky-search]")).toHaveAttribute("data-stuck");
});

test("goes home from the stuck field with nothing left of the band", async ({ page }) => {
  await mockApi(page);
  await page.goto("/?query=Wasser");
  await expect(resultCount(page)).toBeVisible();
  await scrollTo(page, 600);
  await expect(searchBand(page)).toHaveAttribute("data-stuck");

  await homeLink(page).click();

  await expect(homeTitle(page)).toBeVisible();
  await expect(searchBand(page)).toHaveCount(0);
  await expect(page.locator("[data-stuck]")).toHaveCount(0);
});

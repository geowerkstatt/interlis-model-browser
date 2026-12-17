import { expect, test } from "@playwright/test";
import { wasserFileContent } from "./fixtures/modelDetails.js";
import { md5Of, searchResult } from "./fixtures/searchResult.js";
import { mockApi } from "./support/mockApi.js";
import { modelLinks, openFilter, resultCount } from "./support/ui.js";

const wasser = `/detail/${md5Of(1)}/Wasser`;
const wasserLeitungen = `/detail/${md5Of(2)}/Wasser_Leitungen_V1`;
const abwasser = `/detail/${md5Of(3)}/Abwasser_V2`;

test("opens a model from the result list and shows its details, file and catalogue files", async ({ page }) => {
  const requests = await mockApi(page);
  await page.goto("/?query=Wasser");

  await page.getByRole("link", { name: "Wasser", exact: true }).click();

  // The detail page carries the search it was opened from, as its way back.
  await expect(page).toHaveURL(new RegExp(`${wasser}\\?query=Wasser$`));
  await expect(page.getByRole("heading", { name: "Wasser", exact: true })).toBeVisible();
  await expect(page.getByText("Modellablage: INTERLIS Modellablage [interlis.ch]")).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Modellvorschau" })).toHaveValue(wasserFileContent);
  // Sorted by folder depth, then alphabetically.
  await expect(page.getByRole("link", { name: /\.xml$/ })).toHaveText([
    "https://models.interlis.ch/zustaende.xml",
    "https://models.interlis.ch/kataloge/arten.xml",
    "https://models.interlis.ch/kataloge/codes.xml",
    "https://models.interlis.ch/kataloge/wasser/typen.xml",
  ]);
  expect(requests.model.at(-1)).toEqual({ md5: md5Of(1), name: "Wasser" });
});

test("says when a model has no file preview", async ({ page }) => {
  await mockApi(page);

  await page.goto(abwasser);

  await expect(page.getByRole("textbox", { name: "Modellvorschau" })).toHaveValue("Keine Modellvorschau verfügbar");
});

test("says when the model URL is unknown", async ({ page }) => {
  await mockApi(page);

  await page.goto("/detail/ffffffffffffffffffffffffffffffff/Unbekannt");

  await expect(page.getByText("Ungültige Modell-URL")).toBeVisible();
});

test("goes back to the search with its query and results", async ({ page }) => {
  await mockApi(page);
  await page.goto("/?query=Wasser");
  await page.getByRole("link", { name: "Wasser", exact: true }).click();

  await page.getByRole("button", { name: "Zurück zur Suche", exact: true }).click();

  await expect(page).toHaveURL(/\/\?query=Wasser$/);
  await expect(resultCount(page)).toHaveText("12 Modelle gefunden");
});

test("goes back to the search without loading its results again", async ({ page }) => {
  const requests = await mockApi(page);
  await page.goto("/?query=Wasser");
  await page.getByRole("link", { name: "Wasser", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Wasser", exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Zurück zur Suche", exact: true }).click();

  await expect(resultCount(page)).toHaveText("12 Modelle gefunden");
  // The only search request is the one from opening the page; going back takes the results from the cache.
  expect(requests.search).toHaveLength(1);
});

test("keeps the results of the search when refreshing them after an hour fails", async ({ page }) => {
  await page.clock.install();
  let searchFails = false;
  const requests = await mockApi(page, { search: () => (searchFails ? { status: 500 } : { json: searchResult }) });
  await page.goto("/?query=Wasser");
  await page.getByRole("link", { name: "Wasser", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Wasser", exact: true })).toBeVisible();
  searchFails = true;
  await page.clock.fastForward("01:01:00");

  await page.getByRole("button", { name: "Zurück zur Suche", exact: true }).click();

  // Opening the page, then the refresh and its one retry, which both fail.
  await expect.poll(() => requests.search.length).toBe(3);
  // Nothing visible changes when the app handles the failure correctly, so give it time to do it wrong.
  await page.waitForTimeout(500);
  await expect(resultCount(page)).toHaveText("12 Modelle gefunden");
});

test("goes back to the search with the filters it had applied", async ({ page }) => {
  await mockApi(page);
  await page.goto("/?query=Wasser");
  await openFilter(page);
  await page.getByRole("checkbox", { name: "INTERLIS 2.4" }).uncheck();
  await expect(resultCount(page)).toHaveText("5 Modelle gefunden");
  await page.getByRole("link", { name: "Wasser_Leitungen_V1", exact: true }).click();

  await page.getByRole("button", { name: "Zurück zur Suche", exact: true }).click();

  await expect(resultCount(page)).toHaveText("5 Modelle gefunden");
  await expect(page.getByRole("checkbox", { name: "INTERLIS 2.4" })).not.toBeChecked();
});

test("goes back to the search on the page of the list it showed", async ({ page }) => {
  await mockApi(page);
  await page.goto("/?query=Wasser");
  await page.getByRole("navigation").getByRole("button", { name: /\b2$/ }).click();
  await page.getByRole("link", { name: "Hydrologie_V1", exact: true }).click();
  await expect(page).toHaveURL(/\/detail\/.*\/Hydrologie_V1\?query=Wasser&page=2$/);

  await page.getByRole("button", { name: "Zurück zur Suche", exact: true }).click();

  await expect(modelLinks(page)).toHaveText(["SO_Naturgefahren_V1", "Hydrologie_V1"]);
  await expect(page.getByRole("navigation").getByRole("button", { name: /\b2$/ })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

test("goes back to the search in the table view", async ({ page }) => {
  await mockApi(page);
  await page.goto("/?query=Wasser");
  await page.getByRole("button", { name: "Tabelle" }).click();
  await page.getByRole("grid").getByRole("link", { name: "Wasser", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Wasser", exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Zurück zur Suche", exact: true }).click();

  await expect(page.getByRole("grid")).toHaveAttribute("aria-rowcount", "13");
});

test("offers the way to the search when a detail page was opened directly", async ({ page }) => {
  await mockApi(page);
  await page.goto(wasser);

  await page.getByRole("button", { name: "Zur Suche", exact: true }).click();

  await expect(page).toHaveURL(/:44416\/$/);
  await expect(resultCount(page)).toHaveCount(0);
});

test("opens a referenced model directly when exactly one model has its name", async ({ page }) => {
  await mockApi(page);
  await page.goto(wasserLeitungen);

  await page.getByRole("button", { name: "Wasser", exact: true }).click();

  await expect(page).toHaveURL(new RegExp(`${wasser}$`));
  await expect(page.getByRole("heading", { name: "Wasser", exact: true })).toBeVisible();
});

test("searches for a referenced model when no single model has its name", async ({ page }) => {
  // The stub answers every query with the same 12 models, none of which is called "Units".
  const requests = await mockApi(page);
  await page.goto(wasserLeitungen);

  await page.getByRole("button", { name: "Units", exact: true }).click();

  await expect(page).toHaveURL(/\/\?query=Units$/);
  await expect(resultCount(page)).toBeVisible();
  expect(requests.search.at(-1).get("query")).toBe("Units");
});

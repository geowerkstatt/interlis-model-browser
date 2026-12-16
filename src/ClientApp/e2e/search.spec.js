import { expect, test } from "@playwright/test";
import { searchResult } from "./fixtures/searchResult.js";
import { mockApi } from "./support/mockApi.js";
import { modelLinks, resultCount, searchFor, searchInput } from "./support/ui.js";

// Exact name match first, then direct matches before dependsOnModel matches, each newest first.
const firstPage = [
  "Wasser",
  "Wasserbau_V2",
  "SO_Wasserrechte_V1",
  "Abwasser_V2",
  "Wasser_Leitungen_V1",
  "Gewaesserschutz_V1",
  "Fischerei_V1",
  "SO_Gewaesser_V1",
  "Grundwasser_V1_1",
  "SO_Wald_V1",
];
const secondPage = ["SO_Naturgefahren_V1", "Hydrologie_V1"];

test("searches with the Enter key and shows the number of models found", async ({ page }) => {
  const requests = await mockApi(page);
  await page.goto("/");

  await searchFor(page, "Wasser");

  await expect(resultCount(page)).toHaveText("12 Modelle gefunden");
  expect(requests.search.at(-1).get("query")).toBe("Wasser");
});

test("searches with the search button", async ({ page }) => {
  const requests = await mockApi(page);
  await page.goto("/");

  await searchInput(page).fill("Wasser");
  await page.getByRole("button", { name: "search" }).click();

  await expect(resultCount(page)).toHaveText("12 Modelle gefunden");
  expect(requests.search.at(-1).get("query")).toBe("Wasser");
});

test("lists the exact match first, then direct matches before dependsOnModel matches, newest first", async ({
  page,
}) => {
  await mockApi(page);
  await page.goto("/");

  await searchFor(page, "Wasser");

  await expect(modelLinks(page)).toHaveText(firstPage);
  await page.getByRole("navigation").getByRole("button", { name: /\b2$/ }).click();
  await expect(modelLinks(page)).toHaveText(secondPage);
});

test("puts the query into the URL and searches again after a reload", async ({ page }) => {
  const requests = await mockApi(page);
  await page.goto("/");
  await searchFor(page, "Wasser");
  await expect(page).toHaveURL(/\/\?query=Wasser$/);
  const searchesBeforeReload = requests.search.length;

  await page.reload();

  await expect(resultCount(page)).toHaveText("12 Modelle gefunden");
  expect(requests.search.length).toBeGreaterThan(searchesBeforeReload);
  expect(requests.search.at(-1).get("query")).toBe("Wasser");
});

test("runs the search of a shared link", async ({ page }) => {
  const requests = await mockApi(page);

  await page.goto("/?query=Wasser");

  await expect(resultCount(page)).toHaveText("12 Modelle gefunden");
  expect(requests.search.at(-1).get("query")).toBe("Wasser");
});

// On mount the freeSolo Autocomplete treats its value "" as a change and resets the input value to "" (Home.jsx).
test.fixme("fills the search field from a shared link", async ({ page }) => {
  await mockApi(page);

  await page.goto("/?query=Wasser");

  await expect(resultCount(page)).toHaveText("12 Modelle gefunden");
  await expect(searchInput(page)).toHaveValue("Wasser");
});

test("shows zero models when nothing matches", async ({ page }) => {
  await mockApi(page, { search: () => ({ status: 204 }) });
  await page.goto("/");

  await searchFor(page, "Nichts");

  await expect(resultCount(page)).toHaveText("0 Modelle gefunden");
});

test("shows zero models when the search fails", async ({ page }) => {
  await mockApi(page, { search: () => ({ status: 500 }) });
  await page.goto("/");

  await searchFor(page, "Wasser");

  await expect(resultCount(page)).toHaveText("0 Modelle gefunden");
});

test("clears the query, the results and the URL with the reset button", async ({ page }) => {
  await mockApi(page);
  await page.goto("/");
  await searchFor(page, "Wasser");
  await expect(resultCount(page)).toBeVisible();

  await page.getByRole("button", { name: "Suche zurücksetzen" }).click();

  await expect(searchInput(page)).toHaveValue("");
  await expect(resultCount(page)).toHaveCount(0);
  await expect(page).not.toHaveURL(/query=/);
});

test("suggests model names from three characters on and searches for the chosen one", async ({ page }) => {
  const requests = await mockApi(page, { suggest: () => ({ json: ["Wasser", "Wasserbau_V2"] }) });
  await page.goto("/");

  await searchInput(page).pressSequentially("Was");

  await expect.poll(() => requests.suggest.map((params) => params.get("query"))).toEqual(["Was"]);
  await page.getByRole("option", { name: "Wasserbau_V2" }).click();
  await expect.poll(() => requests.search.at(-1)?.get("query")).toBe("Wasserbau_V2");
});

test.fixme("keeps the results of the latest search when an earlier response arrives late (#303)", async ({ page }) => {
  let releaseEarlierResponse;
  const earlierResponseHeld = new Promise((resolve) => (releaseEarlierResponse = resolve));
  await mockApi(page, {
    search: async (params) => {
      if (params.get("query") === "Alt") {
        await earlierResponseHeld;
        return { status: 204 };
      }
      return { json: searchResult };
    },
  });
  await page.goto("/");
  await searchFor(page, "Alt");
  await searchFor(page, "Wasser");
  await expect(resultCount(page)).toHaveText("12 Modelle gefunden");

  releaseEarlierResponse();
  // Nothing visible changes when the app handles the late response correctly, so give it time to do it wrong.
  await page.waitForTimeout(500);

  await expect(resultCount(page)).toHaveText("12 Modelle gefunden");
});

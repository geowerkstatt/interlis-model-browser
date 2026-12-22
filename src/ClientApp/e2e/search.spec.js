import { expect, test } from "@playwright/test";
import { searchResult } from "./fixtures/searchResult.js";
import { mockApi } from "./support/mockApi.js";
import {
  clearButton,
  homeLink,
  modelLinks,
  announcement,
  resultCards,
  resultCount,
  searchFor,
  searchInput,
} from "./support/ui.js";

// Exact name match first, then names that start with the query, then direct matches before dependsOnModel matches,
// each newest first.
const firstPage = [
  "Wasser",
  "Wasserbau_V2",
  "Wasser_Leitungen_V1",
  "SO_Wasserrechte_V1",
  "Abwasser_V2",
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
  await page.getByRole("button", { name: "Suchen", exact: true }).click();

  await expect(resultCount(page)).toHaveText("12 Modelle gefunden");
  expect(requests.search.at(-1).get("query")).toBe("Wasser");
});

test("lists the exact match, then names starting with the query, then direct before dependsOnModel matches", async ({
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

test("loads the results anew when the same search is made again after an hour", async ({ page }) => {
  await page.clock.install();
  const requests = await mockApi(page);
  await page.goto("/");
  await searchFor(page, "Wasser");
  await expect(resultCount(page)).toHaveText("12 Modelle gefunden");
  await page.clock.fastForward("01:01:00");

  await searchInput(page).press("Enter");

  await expect.poll(() => requests.search.length).toBe(2);
});

test("runs the search of a shared link", async ({ page }) => {
  const requests = await mockApi(page);

  await page.goto("/?query=Wasser");

  await expect(resultCount(page)).toHaveText("12 Modelle gefunden");
  expect(requests.search.at(-1).get("query")).toBe("Wasser");
});

test("fills the search field from a shared link", async ({ page }) => {
  await mockApi(page);

  await page.goto("/?query=Wasser");

  await expect(resultCount(page)).toHaveText("12 Modelle gefunden");
  await expect(searchInput(page)).toHaveValue("Wasser");
});

test("shows the term of the search the back button returns to, not text typed since", async ({ page }) => {
  await mockApi(page);
  await page.goto("/");
  await searchFor(page, "Wasser");
  await searchFor(page, "Boden");
  await searchInput(page).fill("Ungesucht");

  await page.goBack();

  await expect(page).toHaveURL(/\/\?query=Wasser$/);
  await expect(searchInput(page)).toHaveValue("Wasser");
});

test("adds no history entry when the same search is made again", async ({ page }) => {
  await mockApi(page);
  await page.goto("/");
  await searchFor(page, "Wasser");
  await expect(resultCount(page)).toHaveText("12 Modelle gefunden");
  await searchFor(page, "Wasser");

  await page.goBack();

  await expect(page).toHaveURL(/:44416\/$/);
});

test("shows zero models and a hint when nothing matches", async ({ page }) => {
  await mockApi(page, { search: () => ({ status: 204 }) });
  await page.goto("/");

  await searchFor(page, "Nichts");

  const hint = "Versuchen Sie es mit einem anderen Suchbegriff.";
  await expect(resultCount(page)).toHaveText("0 Modelle gefunden");
  await expect(page.getByText(hint, { exact: true })).toBeVisible();
  await expect(announcement(page)).toHaveText(`0 Modelle gefunden. ${hint}`);
  await expect(resultCards(page)).toHaveCount(0);
});

test("says that the search failed when it fails on the server twice", async ({ page }) => {
  const requests = await mockApi(page, { search: () => ({ status: 500 }) });
  await page.goto("/");

  await searchFor(page, "Wasser");

  const hint = "Die Modelle konnten nicht geladen werden. Bitte versuchen Sie es später noch einmal.";
  await expect(page.getByRole("heading", { level: 1, name: "Suche fehlgeschlagen" })).toBeVisible();
  await expect(page.getByText(hint, { exact: true })).toBeVisible();
  await expect(announcement(page)).toHaveText(`Suche fehlgeschlagen. ${hint}`);
  await expect(resultCount(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Tabelle" })).toHaveCount(0);
  expect(requests.search).toHaveLength(2);
});

test("tries a search that failed on the server once more and shows its results", async ({ page }) => {
  let searches = 0;
  const requests = await mockApi(page, {
    search: () => (++searches === 1 ? { status: 503 } : { json: searchResult }),
  });
  await page.goto("/");

  await searchFor(page, "Wasser");

  await expect(resultCount(page)).toHaveText("12 Modelle gefunden");
  expect(requests.search).toHaveLength(2);
});

test("does not try a search again that the server rejected as a bad request", async ({ page }) => {
  const requests = await mockApi(page, { search: () => ({ status: 400 }) });
  await page.goto("/");

  await searchFor(page, "Wasser");

  await expect(page.getByRole("heading", { level: 1, name: "Suche fehlgeschlagen" })).toBeVisible();
  expect(requests.search).toHaveLength(1);
});

test("clears only the text with the clear button, the search and its results stay", async ({ page }) => {
  const requests = await mockApi(page);
  await page.goto("/");
  await searchFor(page, "Wasser");
  await expect(resultCount(page)).toHaveText("12 Modelle gefunden");

  await clearButton(page).click();

  await expect(searchInput(page)).toHaveValue("");
  await expect(searchInput(page)).toBeFocused();
  await expect(clearButton(page)).toHaveCount(0);
  await expect(resultCount(page)).toHaveText("12 Modelle gefunden");
  await expect(page).toHaveURL(/\/\?query=Wasser$/);

  // The empty field searches for all models.
  await searchInput(page).press("Enter");
  await expect(page).toHaveURL(/\/\?query=$/);
  await expect.poll(() => requests.search.at(-1).get("query")).toBe("");

  await page.goBack();
  await expect(searchInput(page)).toHaveValue("Wasser");
});

test("shows none of the results left on the way home while the next search loads", async ({ page }) => {
  let releaseResponse;
  const responseHeld = new Promise((resolve) => (releaseResponse = resolve));
  await mockApi(page, {
    search: async (params) => {
      if (params.get("query") === "Boden") {
        await responseHeld;
      }
      return { json: searchResult };
    },
  });
  await page.goto("/");
  await searchFor(page, "Wasser");
  await expect(resultCount(page)).toHaveText("12 Modelle gefunden");
  await homeLink(page).click();

  await searchFor(page, "Boden");

  await expect(page.getByRole("progressbar")).toBeVisible();
  await expect(announcement(page)).toHaveText("Suche läuft …");
  await expect(resultCount(page)).toHaveCount(0);
  await expect(modelLinks(page)).toHaveCount(0);
  releaseResponse();
  await expect(resultCount(page)).toHaveText("12 Modelle gefunden");
});

test("suggests model names from three characters on and searches for the chosen one", async ({ page }) => {
  const requests = await mockApi(page, { suggest: () => ({ json: ["Wasser", "Wasserbau_V2"] }) });
  await page.goto("/");

  await searchInput(page).pressSequentially("Was");

  await expect.poll(() => requests.suggest.map((params) => params.get("query"))).toEqual(["Was"]);
  await page.getByRole("option", { name: "Wasserbau_V2" }).click();
  await expect.poll(() => requests.search.at(-1)?.get("query")).toBe("Wasserbau_V2");
});

test("asks for suggestions once the typing pauses, only for the term typed last", async ({ page }) => {
  const requests = await mockApi(page, { suggest: () => ({ json: ["Wasser", "Wasserbau_V2"] }) });
  await page.goto("/");

  await searchInput(page).pressSequentially("Wasser");

  await expect(page.getByRole("option", { name: "Wasserbau_V2" })).toBeVisible();
  expect(requests.suggest.map((params) => params.get("query"))).toEqual(["Wasser"]);
});

test("keeps the results of the latest search when an earlier response arrives late (#303)", async ({ page }) => {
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

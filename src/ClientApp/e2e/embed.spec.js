import { expect, test } from "@playwright/test";
import { mockApi } from "./support/mockApi.js";
import { modelLinks, resultCount, searchFor } from "./support/ui.js";

const embedDialogTitle = "iFrame oder Embed-Tag zum Einbetten in eine externe Webseite generieren";

async function openEmbedDialog(page) {
  await page.getByLabel(embedDialogTitle).click();
  return page.getByRole("dialog", { name: embedDialogTitle });
}

const iframeTag = (dialog) => dialog.getByRole("textbox", { name: "iFrame-Tag" });
const embedTag = (dialog) => dialog.getByRole("textbox", { name: "Embed-Tag" });

test("sends the filters of an embedded link with every search and hides the filter", async ({ page }) => {
  const requests = await mockApi(page);
  const embeddedLink =
    "/?query=Wasser&hideFilter=true&schemaLanguages=ili2_4&issuers=https%3A%2F%2Fwww.geo.admin.ch&dependsOnModels=Units";

  await page.goto(embeddedLink);
  await expect(resultCount(page)).toBeVisible();
  await searchFor(page, "Boden");

  await expect.poll(() => requests.search.at(-1)?.get("query")).toBe("Boden");
  for (const sent of [requests.search[0], requests.search.at(-1)]) {
    expect(sent.getAll("schemaLanguages")).toEqual(["ili2_4"]);
    expect(sent.getAll("issuers")).toEqual(["https://www.geo.admin.ch"]);
    expect(sent.getAll("dependsOnModels")).toEqual(["Units"]);
  }
  await expect(page.getByRole("button", { name: "Filter", exact: true })).toHaveCount(0);
  await expect(page.getByRole("complementary", { name: "Filter", exact: true })).toHaveCount(0);
});

test("ignores the filter beside the results in an embedded link without the filter", async ({ page }) => {
  await mockApi(page);

  await page.goto("/?query=Wasser&hideFilter=true&schemaLanguage=ili2_4");

  await expect(resultCount(page)).toHaveText("12 Modelle gefunden");
  await expect(page.getByRole("list", { name: "Aktive Filter" })).toHaveCount(0);
});

test("lists only the models of the repositories named in an embedded link", async ({ page }) => {
  // The backend filters by repository; the stub applies the same filter (mockApi.js).
  await mockApi(page);

  await page.goto("/?query=Wasser&repositoryNames=geo.admin.ch");

  await expect(modelLinks(page)).toHaveText([
    "Wasserbau_V2",
    "Gewaesserschutz_V1",
    "Fischerei_V1",
    "Grundwasser_V1_1",
    "Hydrologie_V1",
  ]);
});

test("builds the embed code from the chosen size and filters", async ({ page }) => {
  await mockApi(page);
  await page.goto("/");
  const dialog = await openEmbedDialog(page);

  await dialog.getByLabel("Breite").fill("1000");
  await dialog.getByLabel("Filterbereich ausblenden").check();
  await dialog.getByRole("button", { name: "Zusätzliche Filterkriterien (optional)" }).click();
  await dialog.getByRole("combobox", { name: "Wählen Sie eine oder mehrere Schemasprachen" }).click();
  await page.getByRole("option", { name: "ili2_4" }).click();
  await page.keyboard.press("Escape");
  await dialog.getByLabel("Modellablagen").fill("geo.admin.ch");

  const source =
    /src="https:\/\/ilimodels\.ch\/\?hideFilter=true&schemaLanguages=ili2_4&repositoryNames=geo\.admin\.ch"/;
  await expect(iframeTag(dialog)).toHaveValue(source);
  await expect(iframeTag(dialog)).toHaveValue(/width="1000" height="750"/);
  await expect(iframeTag(dialog)).not.toBeEditable();
  await expect(embedTag(dialog)).toHaveValue(source);
});

test.describe("with clipboard access", () => {
  test.use({ permissions: ["clipboard-read", "clipboard-write"] });

  test("copies exactly the embed tag it shows", async ({ page }) => {
    await mockApi(page);
    await page.goto("/");
    const dialog = await openEmbedDialog(page);
    const shownTag = await embedTag(dialog).inputValue();

    await dialog.getByRole("button", { name: "In die Zwischenablage kopieren" }).last().click();

    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(shownTag);
  });
});

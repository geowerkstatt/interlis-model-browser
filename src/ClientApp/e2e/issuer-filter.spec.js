import { expect, test } from "@playwright/test";
import { model, repositories, repositoryNode } from "./fixtures/searchResult.js";
import { mockApi } from "./support/mockApi.js";
import {
  expectOptions,
  filterOption,
  filterPanel,
  modelLinks,
  openFilter,
  removeChip,
  resultCount,
  searchFor,
} from "./support/ui.js";

/** A result with one model per entry, [name, issuer, schema language]. */
const resultOf = (entries) =>
  repositoryNode(
    repositories.interlis,
    entries.map(([name, issuer, schemaLanguage = "ili2_4"], index) =>
      model(repositories.interlis, { id: index + 1, name, schemaLanguage, issuer, published: "2024-01-01" }),
    ),
  );

// The spellings of issuers as they occur on ilimodels.ch.
const issuers = resultOf([
  ["Bafu_A", "http://models.geo.admin.ch/BAFU"],
  ["Bafu_B", "https://models.geo.admin.ch/BAFU"],
  ["Bafu_C", "https://models.geo.admin.ch/BAFU/"],
  ["Bafu_D", "https://MODELS.geo.admin.ch//bafu", "ili2_3"],
  ["Blw_A", "https://models.geo.admin.ch/BLW"],
  ["Blw_B", "https://models.geo.admin.ch/BLW"],
  ["Blw_C", "https://www.blw.admin.ch/", "ili2_3"],
  ["Geo_A", "https://www.geo.admin.ch"],
  ["Mail_A", "mailto:info@blw.admin.ch"],
  ["Afu_A", "https://geo.so.ch/models/AFU"],
  ["Afu_B", "http://www.afu.so.ch"],
  ["Agi_A", "http://agi.so.ch"],
  ["Sz_A", "https://models.geo.sz.ch"],
  ["Sz_B", "http://www.sz.ch/"],
  ["Vaud_A", "https://www.vd.ch"],
  ["None_A", null],
  ["None_B", null],
  ["None_C", null],
]);

const domains = [
  "admin.ch, 9 Modelle",
  "so.ch, 3 Modelle",
  "sz.ch, 2 Modelle",
  "vd.ch, 1 Modell",
  "Ohne Angabe, 3 Modelle",
];
const adminOffices = ["BAFU, 4 Modelle", "BLW, 3 Modelle", "geo.admin.ch, 1 Modell", "info@blw.admin.ch, 1 Modell"];
const chips = (page) => page.getByRole("list", { name: "Aktive Filter" }).getByRole("listitem");

test.beforeEach(async ({ page }) => {
  await mockApi(page, { search: () => ({ json: issuers }) });
  await page.goto("/?query=Wasser");
  await openFilter(page);
});

test("lists the domains first, and the offices of a domain once it is selected", async ({ page }) => {
  await expectOptions(page, "Herausgeber", domains);

  await filterOption(page, "admin.ch").check();

  await expect(resultCount(page)).toHaveText("9 Modelle gefunden");
  await expect(page).toHaveURL(/\/\?query=Wasser&issuer=admin\.ch$/);
  await expectOptions(page, "Herausgeber", [domains[0], ...adminOffices, ...domains.slice(1)]);
  await expect(page.getByRole("group", { name: "admin.ch", exact: true }).getByRole("checkbox")).toHaveCount(4);
  // None selected below the domain stands for all of it.
  await expect(filterOption(page, "BAFU")).not.toBeChecked();

  await filterOption(page, "admin.ch").uncheck();

  await expectOptions(page, "Herausgeber", domains);
  await expect(resultCount(page)).toHaveText("18 Modelle gefunden");
});

test("shows a domain with a single issuer without a second level", async ({ page }) => {
  await filterOption(page, "vd.ch").check();
  await expect(modelLinks(page)).toHaveText(["Vaud_A"]);
  await expectOptions(page, "Herausgeber", domains);
});

test("merges the spellings of an office and tells all its addresses", async ({ page }) => {
  await filterOption(page, "admin.ch").check();
  await filterOption(page, "so.ch").check();

  await expect(filterOption(page, "BAFU", 4)).toHaveAccessibleDescription("models.geo.admin.ch/BAFU");
  await expect(filterOption(page, "BLW", 3)).toHaveAccessibleDescription("models.geo.admin.ch/BLW blw.admin.ch");
  await expect(filterOption(page, "AFU", 2)).toHaveAccessibleDescription("afu.so.ch geo.so.ch/models/AFU");
  // The label is the address already.
  await expect(filterOption(page, "geo.admin.ch", 1)).toHaveAccessibleDescription("");
  await expect(filterOption(page, "info@blw.admin.ch", 1)).toHaveAccessibleDescription("");
});

test("narrows a domain to the selected offices", async ({ page }) => {
  await filterOption(page, "admin.ch").check();
  await filterOption(page, "BLW").check();

  await expect(modelLinks(page)).toHaveText(["Blw_A", "Blw_B", "Blw_C"]);
  await expect(filterOption(page, "admin.ch")).toBeChecked({ indeterminate: true });
  await expect(page).toHaveURL(/\/\?query=Wasser&issuer=admin\.ch%2Fblw$/);
  await expect(chips(page)).toHaveCount(1);
  await expect(removeChip(page, "Herausgeber admin.ch › BLW")).toBeVisible();

  await filterOption(page, "BAFU").check();
  await filterOption(page, "Ohne Angabe").check();

  await expect(resultCount(page)).toHaveText("10 Modelle gefunden");
  await expect(chips(page)).toHaveCount(3);
});

test("widens a partly selected domain to all of it with one click and removes it with the next", async ({ page }) => {
  await page.goto("/?query=Wasser&issuer=admin.ch/blw&issuer=admin.ch/bafu");
  await expect(resultCount(page)).toHaveText("7 Modelle gefunden");
  await expect(filterOption(page, "admin.ch")).toBeChecked({ indeterminate: true });

  await filterOption(page, "admin.ch").click();

  await expect(filterOption(page, "admin.ch")).toBeChecked();
  await expect(filterOption(page, "BLW")).not.toBeChecked();
  await expect(resultCount(page)).toHaveText("9 Modelle gefunden");
  await expect(page).toHaveURL(/\/\?query=Wasser&issuer=admin\.ch$/);

  await filterOption(page, "admin.ch").click();

  await expect(filterOption(page, "admin.ch")).not.toBeChecked();
  await expect(resultCount(page)).toHaveText("18 Modelle gefunden");
});

test("selects the whole domain when its last office is unticked, but nothing when its chip is removed", async ({
  page,
}) => {
  await page.goto("/?query=Wasser&issuer=admin.ch/blw");
  await filterOption(page, "BLW").uncheck();

  await expect(filterOption(page, "admin.ch")).toBeChecked();
  await expect(resultCount(page)).toHaveText("9 Modelle gefunden");

  await filterOption(page, "BLW").check();
  await removeChip(page, "Herausgeber admin.ch › BLW").click();

  await expect(filterOption(page, "admin.ch")).not.toBeChecked();
  await expect(resultCount(page)).toHaveText("18 Modelle gefunden");
});

test("tells the domain itself from the issuer of the same name", async ({ page }) => {
  await filterOption(page, "sz.ch", 2).check();
  await expect(modelLinks(page)).toHaveText(["Sz_A", "Sz_B"]);

  await filterOption(page, "sz.ch", 1).check();

  await expect(modelLinks(page)).toHaveText(["Sz_B"]);
  await expect(filterOption(page, "sz.ch", 2)).toBeChecked({ indeterminate: true });
});

test("filters the models without an issuer", async ({ page }) => {
  await filterOption(page, "Ohne Angabe").check();

  await expect(modelLinks(page)).toHaveText(["None_A", "None_B", "None_C"]);
  await expect(removeChip(page, "Herausgeber Ohne Angabe")).toBeVisible();
});

test("counts both levels under the filters of the other groups", async ({ page }) => {
  await filterOption(page, "admin.ch").check();
  await filterOption(page, "INTERLIS 2.3").check();

  await expectOptions(page, "Herausgeber", [
    "admin.ch, 2 Modelle",
    "BAFU, 1 Modell",
    "BLW, 1 Modell",
    "geo.admin.ch, 0 Modelle",
    "info@blw.admin.ch, 0 Modelle",
    "so.ch, 0 Modelle",
    "sz.ch, 0 Modelle",
    "vd.ch, 0 Modelle",
    "Ohne Angabe, 0 Modelle",
  ]);
  await expect(filterOption(page, "geo.admin.ch")).toBeDisabled();
  await expect(filterOption(page, "BLW")).toBeEnabled();
});

test("ignores single offices of a domain that a link selects as a whole", async ({ page }) => {
  await page.goto("/?query=Wasser&issuer=admin.ch/blw&issuer=admin.ch");

  await expect(resultCount(page)).toHaveText("9 Modelle gefunden");
  await expect(filterOption(page, "admin.ch")).toBeChecked();
  await expect(chips(page)).toHaveCount(1);
});

test("keeps a selected office that a new search lacks, with no models", async ({ page }) => {
  await mockApi(page, {
    search: (params) => ({
      json: params.get("query") === "Boden" ? resultOf([["Agi_A", "http://agi.so.ch"]]) : issuers,
    }),
  });
  await filterOption(page, "admin.ch").check();
  await filterOption(page, "BLW").check();

  await searchFor(page, "Boden");

  await expect(resultCount(page)).toHaveText("0 Modelle gefunden");
  await expectOptions(page, "Herausgeber", ["so.ch, 1 Modell", "admin.ch, 0 Modelle", "blw, 0 Modelle"]);
  await expect(filterOption(page, "admin.ch")).toBeChecked({ indeterminate: true });
  await expect(filterOption(page, "blw")).toBeChecked();

  await removeChip(page, "Herausgeber admin.ch › blw").click();

  await expect(resultCount(page)).toHaveText("1 Modell gefunden");
  await expectOptions(page, "Herausgeber", ["so.ch, 1 Modell"]);
});

test("keeps long addresses and their numbers within the sidebar", async ({ page }) => {
  const longPath = "2_Natur_und_Umwelt/F_Geologie_Boden_Naturbedingte_Risiken";
  await mockApi(page, {
    search: () => ({
      json: resultOf([
        ["Tg_A", `https://models.geo.tg.ch/${longPath}`],
        ["Tg_B", "https://models.geo.tg.ch"],
      ]),
    }),
  });
  await page.goto("/?query=Wasser&issuer=tg.ch");

  const count = page.getByRole("group", { name: "tg.ch" }).getByText("1", { exact: true });
  await expect(count).toHaveCount(2);
  const sidebar = await filterPanel(page).boundingBox();
  for (const number of await count.all()) {
    const { x, width } = await number.boundingBox();
    expect(x + width).toBeLessThanOrEqual(sidebar.x + sidebar.width - 16);
  }
});

test("leaves the other office selected when one of two goes, by its box or its chip", async ({ page }) => {
  await page.goto("/?query=Wasser&issuer=admin.ch/bafu&issuer=admin.ch/blw&issuer=admin.ch/geo");
  await expect(resultCount(page)).toHaveText("8 Modelle gefunden");

  await filterOption(page, "BAFU").uncheck();

  await expect(resultCount(page)).toHaveText("4 Modelle gefunden");
  await expect(page).toHaveURL(/\/\?query=Wasser&issuer=admin\.ch%2Fblw&issuer=admin\.ch%2Fgeo$/);
  await expect(filterOption(page, "admin.ch")).toBeChecked({ indeterminate: true });

  await removeChip(page, "Herausgeber admin.ch › geo.admin.ch").click();

  await expect(modelLinks(page)).toHaveText(["Blw_A", "Blw_B", "Blw_C"]);
  await expect(filterOption(page, "BLW")).toBeChecked();
  await expect(filterOption(page, "admin.ch")).toBeChecked({ indeterminate: true });
});

test("works with the keyboard and keeps the focus when an office goes away with its tick", async ({ page }) => {
  await mockApi(page, { search: () => ({ json: resultOf([["Vaud_A", "https://www.vd.ch"]]) }) });
  await page.goto("/?query=Wasser&issuer=vd.ch/vd.ch&issuer=admin.ch/blw");
  const office = (domain) => page.getByRole("group", { name: domain, exact: true }).getByRole("checkbox");

  // The only office of the result's domain, whose list closes.
  await office("vd.ch").focus();
  await page.keyboard.press("Space");
  await expect(office("vd.ch")).toHaveCount(0);
  await expect(filterOption(page, "vd.ch")).toBeFocused();
  await expect(filterOption(page, "vd.ch")).toBeChecked();

  // An office that the result lacks.
  await office("admin.ch").focus();
  await page.keyboard.press("Space");
  await expect(office("admin.ch")).toHaveCount(0);
  await expect(filterOption(page, "admin.ch")).toBeFocused();
});

test("keeps the focus on an office that stays in the list", async ({ page }) => {
  await page.goto("/?query=Wasser&issuer=admin.ch/blw");
  await filterOption(page, "BLW").focus();
  await page.keyboard.press("Space");

  await expect(filterOption(page, "admin.ch")).toBeChecked();
  await expect(filterOption(page, "BLW")).toBeFocused();

  await filterOption(page, "BLW").press("Space");
  await filterOption(page, "admin.ch").press("Space");

  await expect(filterOption(page, "admin.ch")).toBeChecked();
  await expect(filterOption(page, "admin.ch")).toBeFocused();
});

for (const [title, value, models] of [
  ["an office in capitals", "admin.ch/BLW", ["Blw_A", "Blw_B", "Blw_C"]],
  ["a domain in capitals", "VD.ch", ["Vaud_A"]],
  ["a domain with a closing slash", "vd.ch/", ["Vaud_A"]],
  ["an issuer as the models state it", "https://www.blw.admin.ch", ["Blw_A", "Blw_B", "Blw_C"]],
  ["a mail address as the models state it", "mailto:info@blw.admin.ch", ["Mail_A"]],
]) {
  test(`reads ${title} from a link`, async ({ page }) => {
    await page.goto(`/?query=Wasser&issuer=${encodeURIComponent(value)}`);

    await expect(modelLinks(page)).toHaveText(models);
    await expect(chips(page)).toHaveCount(1);
  });
}

test("finds a place for issuers that are no plain address", async ({ page }) => {
  await mockApi(page, {
    search: () => ({
      json: resultOf([
        ["Dot", "https://www.geo.admin.ch."],
        ["Port", "https://geo.admin.ch:8080/?lang=de#top"],
        ["Mail", "mailto:info@"],
        ["Text", "Dr. Muster Ing. AG / Aarau"],
        ["Dash", "-"],
        ["Empty", " "],
      ]),
    }),
  });
  await page.goto("/?query=Wasser");

  await expectOptions(page, "Herausgeber", [
    "admin.ch, 2 Modelle",
    "dr. muster ing. ag aarau, 1 Modell",
    "info@, 1 Modell",
    "Ohne Angabe, 2 Modelle",
  ]);

  await filterOption(page, "info@").check();
  await filterOption(page, "dr. muster ing. ag aarau").check();

  await expect(modelLinks(page)).toHaveText(["Mail", "Text"]);
});

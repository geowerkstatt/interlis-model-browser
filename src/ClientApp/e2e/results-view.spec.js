import { expect, test } from "@playwright/test";
import { md5Of, searchModels } from "./fixtures/searchResult.js";
import { mockApi } from "./support/mockApi.js";
import { resultCount } from "./support/ui.js";

test("shows the same models in the table view and opens a model from it", async ({ page }) => {
  await mockApi(page);
  await page.goto("/?query=Wasser");
  await expect(resultCount(page)).toHaveText("12 Modelle gefunden");

  await page.getByRole("button", { name: "Tabelle" }).click();

  const table = page.getByRole("grid");
  await expect(table.getByRole("columnheader", { name: "Modellbezeichnung" })).toBeVisible();
  // aria-rowcount counts the header row; it does not depend on how many rows the grid has rendered.
  await expect(table).toHaveAttribute("aria-rowcount", "13");
  // The first page shows 10 of them.
  const tableLinks = table.getByRole("link");
  await expect(tableLinks).toHaveCount(10);
  expect(searchModels.map((model) => model.name)).toEqual(expect.arrayContaining(await tableLinks.allTextContents()));
  await table.getByRole("link", { name: "Wasser", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/detail/${md5Of(1)}/Wasser\\?query=Wasser&view=table$`));
});

test("shows and hides columns of the table view with the column chooser", async ({ page }) => {
  await mockApi(page);
  await page.goto("/?query=Wasser");
  await page.getByRole("button", { name: "Tabelle" }).click();
  const table = page.getByRole("grid");
  await expect(table.getByRole("columnheader", { name: "Herausgeber" })).toBeVisible();
  await expect(table.getByRole("columnheader", { name: "Titel" })).toHaveCount(0);

  await page.getByRole("button", { name: "Spalten" }).click();
  await page.getByRole("checkbox", { name: "Titel" }).check();
  await page.getByRole("checkbox", { name: "Herausgeber" }).uncheck();

  await expect(table.getByRole("columnheader", { name: "Titel" })).toBeVisible();
  await expect(table.getByRole("columnheader", { name: "Herausgeber" })).toHaveCount(0);
});

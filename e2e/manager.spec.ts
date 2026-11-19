// Управляющий: итоги, сверка наличных, выгрузка Excel, отчёт за мастера, изоляция точек.
import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { acceptDialogs, db, login, orgId } from "./helpers";

test("сверка наличных: ввёл сумму в кассе → видна разница", async ({ page }) => {
  await login(page, "manager");
  await expect(page).toHaveURL(/\/stats/);
  await expect(page.getByRole("heading", { name: "Сверка наличных" })).toBeVisible();

  await page.getByRole("textbox", { name: "В кассе KGS" }).fill("1");
  await page.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(page.getByText("Сохранено")).toBeVisible();
  await expect(page.getByText(/Разница: (не хватает|лишние|сходится)/).first()).toBeVisible();
  expect(await db.cashCount.count()).toBeGreaterThan(0);
});

test("выгрузка в Excel: настоящий .xlsx", async ({ page }) => {
  await login(page, "manager");
  await expect(page).toHaveURL(/\/stats/);
  await page.getByRole("link", { name: "Отчёты" }).click();

  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: /Скачать отчёты/ }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^tyiyn_.*\.xlsx$/);
  const bytes = await readFile((await file.path())!);
  expect(bytes.subarray(0, 2).toString()).toBe("PK"); // zip — значит, xlsx
});

test("отчёт от имени мастера — с пометкой, кто внёс", async ({ page }) => {
  await acceptDialogs(page);
  await login(page, "manager");
  await expect(page).toHaveURL(/\/stats/);
  await page.getByRole("link", { name: "Новый" }).click();

  await page.getByRole("button", { name: "Сотрудник" }).click();
  await page.getByRole("option", { name: "Эрлан" }).click();
  await page.getByLabel("Сумма").fill("777");
  await page.getByRole("radio", { name: "Наличные" }).click();
  await page.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(page.getByText(/Отчёт сохранён/)).toBeVisible();

  const r = await db.report.findFirstOrThrow({ where: { amount: 77700 }, include: { master: true, createdBy: true } });
  expect(r.master.login).toBe("erlan");
  expect(r.createdBy.login).toBe("manager");
});

test("управляющий не видит вторую точку даже по прямой ссылке", async ({ page }) => {
  await login(page, "manager");
  await expect(page).toHaveURL(/\/stats/);
  const vostok = await orgId("Восток-5");
  expect((await page.request.get(`/api/export?org=${vostok}`)).status()).toBe(404);
  await expect(page.getByText("Восток-5")).toHaveCount(0);
});

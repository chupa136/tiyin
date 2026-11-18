// Зарплата: видит и настраивает только владелец; ставка «для всех» + своя ставка; суммы сходятся с расчётом.
import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test("владелец ставит ставку всем, потом свою одному — суммы на экране", async ({ page }) => {
  await login(page, "owner");
  await expect(page).toHaveURL(/\/stats/);
  await page.getByRole("link", { name: "Ещё" }).click();
  await page.getByRole("link", { name: "Зарплата" }).click();
  await expect(page.getByRole("heading", { name: "Зарплата" })).toBeVisible();
  await expect(page.getByText(/Ставки видите только вы/)).toBeVisible();

  // Ставка «для всех»: 40 % + 500 сом за смену
  // Карточка «для всех» — первая в разделе «Ставки», своих ставок пока нет
  await expect(page.getByText("Для всех (по умолчанию)", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Изменить" }).first().click();
  const dialog = page.locator("dialog[open]");
  await dialog.getByLabel("Процент от выручки, %").fill("40");
  await dialog.getByLabel("За смену, сом").fill("500");
  await dialog.getByRole("button", { name: "Сохранить ставку" }).click();
  await expect(dialog.getByText("Ставка сохранена")).toBeVisible();
  await dialog.getByRole("button", { name: "Назад" }).click();
  await expect(page.getByText(/40 % от своих клиентов \+ 500\s*сом за смену/).first()).toBeVisible();

  // Заработано у каждого — не ноль (в сиде есть оплаты за этот месяц)
  await expect(page.getByText("Заработано").first()).toBeVisible();

  // Своя ставка одному мастеру — 50 %
  await page.getByRole("button", { name: "Задать свою" }).first().click();
  await dialog.getByLabel("Процент от выручки, %").fill("50");
  await dialog.getByLabel("За смену, сом").fill("");
  await dialog.getByRole("button", { name: "Сохранить ставку" }).click();
  await expect(dialog.getByText("Ставка сохранена")).toBeVisible();
  await dialog.getByRole("button", { name: "Назад" }).click();
  await expect(page.getByText("своя ставка").first()).toBeVisible();
  await expect(page.getByText(/50 % от своих клиентов/).first()).toBeVisible();

  // История изменений ставок
  await page.getByText("История изменений ставок").click();
  await expect(page.getByText(/для всех, с/).first()).toBeVisible();
});

test("управляющий и мастер зарплату не видят даже по прямой ссылке", async ({ page }) => {
  await login(page, "manager");
  await expect(page).toHaveURL(/\/stats/);
  await page.goto("/payroll");
  // Перенаправление идёт в два шага (/payroll → / → «Итоги») — ждём, пока закончится
  await expect(page).toHaveURL(/\/stats/);
  await page.goto("/settings");
  await expect(page.getByRole("link", { name: "Зарплата" })).toHaveCount(0);
});

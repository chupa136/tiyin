// Админ: подписка (красная полоса у владельца), уведомления в колокольчик, добавить сотрудника в точку.
import { expect, test } from "@playwright/test";
import { db, login, logout } from "./helpers";

test("подписка: просрочено → красная полоса у владельца; +1 месяц → полосы нет", async ({ page }) => {
  // Срок в прошлом ставим напрямую (как будто месяц прошёл)
  await db.business.updateMany({ where: { name: "Барбершоп Тимура" }, data: { paidUntil: new Date("2026-01-31") } });

  await login(page, "owner");
  await expect(page.getByRole("alert").filter({ hasText: "Подписка не оплачена" })).toBeVisible();
  await logout(page);

  await login(page, "admin");
  await expect(page).toHaveURL(/\/admin/);
  const card = page.locator("div", { has: page.getByText("Барбершоп Тимура", { exact: true }) }).filter({ hasText: "Подписка" }).last();
  await expect(card.getByText(/не оплачено с/)).toBeVisible();
  await card.getByRole("button", { name: "+1 месяц" }).click();
  await expect(card.getByText(/оплачено до .* осталось/)).toBeVisible();
  await logout(page);

  await login(page, "owner");
  await expect(page).toHaveURL(/\/stats/);
  await expect(page.getByText("Подписка не оплачена")).toHaveCount(0);
});

test("уведомление выбранным людям точки → колокольчик с цифрой → прочитал → цифра пропала", async ({ page }) => {
  await login(page, "admin");
  await page.getByRole("link", { name: "Уведомления" }).click();
  await page.getByLabel("Заголовок").fill("Проверка связи");
  await page.getByLabel("Текст").fill("Завтра обновление приложения");
  await page.getByRole("radio", { name: "Точке / людям" }).click();
  await page.getByRole("button", { name: "Точка" }).click();
  await page.getByRole("option", { name: /Центр/ }).click();
  // Только Эрлан
  await page.getByRole("button", { name: "Снять всех" }).click();
  await page.getByRole("checkbox", { name: /Эрлан/ }).check();
  await page.getByRole("button", { name: "Отправить" }).click();
  await expect(page.getByText("Отправлено: 1 человеку")).toBeVisible();
  await logout(page);

  await login(page, "erlan");
  const bell = page.getByRole("link", { name: /Уведомления\. Непрочитанных: 1/ });
  await expect(bell).toBeVisible();
  await bell.click();
  await expect(page.getByText("Проверка связи")).toBeVisible();
  await expect(page.getByText("Завтра обновление приложения")).toBeVisible();
  await expect(page.getByRole("link", { name: /Непрочитанных/ })).toHaveCount(0);

  // Другому мастеру той же точки не пришло
  await logout(page);
  await login(page, "nurlan");
  await expect(page.getByRole("link", { name: /Непрочитанных/ })).toHaveCount(0);
});

test("админ добавляет мастера в точку — тот входит", async ({ page }) => {
  const loginName = `new_${Date.now().toString(36).slice(-5)}`;
  await login(page, "admin");
  await expect(page).toHaveURL(/\/admin/);
  await page.locator("summary", { hasText: "Центр" }).first().click(); // раскрыть точку
  await page.getByRole("button", { name: "+ Добавить сотрудника" }).first().click();
  const dialog = page.locator("dialog[open]");
  await dialog.getByLabel("Имя").fill("Новый Мастер");
  await dialog.getByLabel(/^Логин/).fill(loginName);
  await dialog.getByRole("button", { name: "Создать" }).click();
  await expect(dialog.getByText("Сотрудник добавлен")).toBeVisible();
  const [, password] = (await dialog.locator(".font-mono").innerText()).trim().split(" / ");
  await dialog.getByRole("button", { name: "Назад" }).click();
  await logout(page);

  await login(page, loginName, password);
  await expect(page).toHaveURL(/\/settings\/password/);
});

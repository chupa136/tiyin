// Админ: подписка (красная полоса у владельца), уведомления в колокольчик, добавить сотрудника в точку.
import { expect, test } from "@playwright/test";
import { confirmAppDialog, db, login, logout, userId } from "./helpers";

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

test("админ исправляет отправленное (снова горит у получателя), потом удаляет (пропадает)", async ({ page }) => {
  const [admin, erlan] = await Promise.all([userId("admin"), userId("erlan")]);
  await db.notification.create({
    data: {
      title: "Опечатка в датте",
      body: "Собрание в 18:00",
      audience: "тест",
      createdById: admin,
      recipients: { create: { userId: erlan, readAt: new Date() } }, // уже прочитал
    },
  });

  await login(page, "admin");
  await page.getByRole("link", { name: "Уведомления" }).click();
  const item = page.locator("div").filter({ hasText: "Опечатка в датте" }).filter({ has: page.getByRole("button", { name: "Изменить" }) }).last();
  await item.getByRole("button", { name: "Изменить" }).click();
  await page.getByRole("textbox", { name: "Заголовок" }).last().fill("Собрание перенесли");
  await page.getByRole("textbox", { name: "Текст" }).last().fill("Начало в 19:30, не в 18");
  await page.getByRole("button", { name: "Сохранить" }).click();
  await expect(page.getByText("Собрание перенесли", { exact: true })).toBeVisible();
  await logout(page);

  // Исправленное снова «новое» у получателя
  await login(page, "erlan");
  const bell = page.getByRole("link", { name: /Уведомления\. Непрочитанных: 1/ });
  await expect(bell).toBeVisible();
  await bell.click();
  await expect(page.getByText("Начало в 19:30, не в 18")).toBeVisible();
  await logout(page);

  // Удаление — пропадает у получателя
  await login(page, "admin");
  await page.getByRole("link", { name: "Уведомления" }).click();
  await page
    .locator("div")
    .filter({ hasText: "Собрание перенесли" })
    .filter({ has: page.getByRole("button", { name: "Удалить" }) })
    .last()
    .getByRole("button", { name: "Удалить" })
    .click();
  await confirmAppDialog(page, "Удалить");
  await expect(page.getByText("Собрание перенесли", { exact: true })).toHaveCount(0);
  expect(await db.notification.count({ where: { title: "Собрание перенесли" } })).toBe(0);
  await logout(page);

  await login(page, "erlan");
  await page.goto("/notifications");
  await expect(page.getByText("Собрание перенесли")).toHaveCount(0);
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
  await dialog.getByLabel("Временный пароль").fill("start-123");
  await dialog.getByRole("button", { name: "Создать" }).click();
  await expect(dialog.getByText("Сотрудник добавлен")).toBeVisible();
  await expect(dialog.locator(".font-mono")).toHaveText(`${loginName} / start-123`);
  await dialog.getByRole("button", { name: "Назад" }).click();
  await logout(page);

  // Вошёл паролем, который вписал админ
  await login(page, loginName, "start-123");
  await expect(page).toHaveURL(/\/settings\/password/);
});

test("отчёты в админке: заголовок «Сумма» → «Сначала большие» — по убыванию по всем отчётам; фильтр по типу", async ({ page }) => {
  await login(page, "admin");
  await expect(page).toHaveURL(/\/admin/);
  await page.goto("/admin/reports?from=2026-01-01&to=2026-12-31");
  await page.locator("thead").getByRole("button", { name: /Сумма/ }).click();
  await page.getByRole("menuitem", { name: "Сначала большие" }).click();
  await expect(page).toHaveURL(/sort=amount&dir=desc/);
  const max = await db.report.aggregate({ _max: { amount: true }, where: { currency: "KGS" } });
  // Первая строка — самая большая сумма
  const first = await page.locator("tbody tr").first().locator("td").nth(3).innerText();
  expect(Number(first.replace(/\D/g, ""))).toBeGreaterThanOrEqual(Math.floor((max._max.amount ?? 0) / 100));

  await page.locator("thead").getByRole("button", { name: /Тип/ }).click();
  await page.getByRole("menuitem", { name: "Наличные" }).click();
  await expect(page).toHaveURL(/type=CASH/);
  await expect(page.locator("tbody tr td:nth-child(5)").filter({ hasNotText: "Наличные" })).toHaveCount(0);
});

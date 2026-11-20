// Мелкие правки после ручной проверки (TZ 12е): Ж9 — экран помнит точку/период, Ж12 — «Сохранить»,
// Ж13 — «Имя (я)» вместо «Я сам», Ж14 — пароль виден, пока держишь «глаз».
import { expect, test } from "@playwright/test";
import { db, login, orgId } from "./helpers";

test("Ж9: «Мои деньги» помнят выбранную точку, «Зарплата» — период", async ({ page }) => {
  await login(page, "damir");
  await expect(page).toHaveURL(/\/report\/new/);
  const east = await orgId("Восток-5");
  await page.goto(`/my-pay?org=${east}`);
  await expect(page.getByRole("link", { name: "Восток-5" })).toHaveAttribute("aria-current", "page");

  // Ушёл на другой экран и вернулся «из меню» — без параметров в адресе
  await page.goto("/reports");
  await page.goto("/my-pay");
  await expect(page.getByRole("link", { name: "Восток-5" })).toHaveAttribute("aria-current", "page");

  // Выбрал другую точку — теперь помнится она
  await page.getByRole("link", { name: "Центр" }).click();
  await expect(page.getByRole("link", { name: "Центр" })).toHaveAttribute("aria-current", "page");
  await page.goto("/settings");
  await page.goto("/my-pay");
  await expect(page.getByRole("link", { name: "Центр" })).toHaveAttribute("aria-current", "page");
});

test("Ж9: у владельца «Зарплата» помнит период — и на странице человека", async ({ page }) => {
  await login(page, "owner");
  await expect(page).toHaveURL(/\/stats/);
  await page.goto("/payroll");
  await page.getByRole("link", { name: "Прошлый месяц" }).click();
  await expect(page.getByRole("link", { name: "Прошлый месяц" })).toHaveClass(/bg-accent/);
  await page.goto("/stats");
  await page.goto("/payroll");
  await expect(page.getByRole("link", { name: "Прошлый месяц" })).toHaveClass(/bg-accent/);
  await expect(page.getByRole("link", { name: "Этот месяц" })).not.toHaveClass(/bg-accent/);
  // Вернуть как было — другие тесты ждут «Этот месяц»
  await page.getByRole("link", { name: "Этот месяц" }).click();
  await expect(page.getByRole("link", { name: "Этот месяц" })).toHaveClass(/bg-accent/);
});

test("Ж12, Ж13: в форме владельца — «Тимур (я)» первым, кнопка «Сохранить»; в фильтре «Отчётов» — тоже «(я)»", async ({ page }) => {
  await login(page, "owner");
  await expect(page).toHaveURL(/\/stats/);
  await page.goto("/report/new");
  await expect(page.getByRole("button", { name: "Сохранить", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Сохранить отчёт" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Сотрудник", exact: true })).toContainText("Тимур (я)");
  await expect(page.getByText("Я сам")).toHaveCount(0);

  await page.goto("/reports");
  await page.getByRole("button", { name: "Сотрудник", exact: true }).click();
  await expect(page.getByRole("option", { name: "Тимур (я)" })).toBeVisible();
});

test("Ж14: пароль виден, только пока держишь «глаз»", async ({ page }) => {
  await page.goto("/login");
  const field = page.getByLabel("Пароль", { exact: true });
  await field.fill("secret-123");
  await field.focus();
  await expect(field).toHaveAttribute("type", "password");
  const eye = page.getByRole("button", { name: /Показать пароль/ });

  await eye.hover();
  await page.mouse.down();
  await expect(field).toHaveAttribute("type", "text");
  // Фокус остался в поле — клавиатура телефона не прячется
  await expect(field).toBeFocused();
  await page.mouse.up();
  await expect(field).toHaveAttribute("type", "password");

  // Нажал и увёл палец/мышь с кнопки — тоже скрылось
  await eye.hover();
  await page.mouse.down();
  await expect(field).toHaveAttribute("type", "text");
  await page.mouse.move(5, 5);
  await expect(field).toHaveAttribute("type", "password");
  await page.mouse.up();

  // Не переключатель и не отправляет форму: просто клик — остаёмся на входе, пароль скрыт
  await eye.click();
  await expect(field).toHaveAttribute("type", "password");
  await expect(page).toHaveURL(/\/login/);
  await expect(field).toHaveValue("secret-123");
});

test("Ж3: «Действует с» — с первого отчёта, если ставки нет; с сегодня, если была", async ({ page }) => {
  await login(page, "owner");
  await expect(page).toHaveURL(/\/stats/);
  const orgName = (await page.getByRole("button", { name: "Точка" }).innerText()).trim();
  const org = await db.organization.findFirstOrThrow({ where: { name: orgName }, select: { id: true } });
  await db.payRate.deleteMany({ where: { organizationId: org.id } });
  const first = await db.report.findFirstOrThrow({
    where: { organizationId: org.id, deletedAt: null },
    orderBy: { businessDate: "asc" },
    select: { businessDate: true },
  });
  const firstDay = first.businessDate.toISOString().slice(0, 10);

  await page.goto("/payroll");
  const openDefault = () =>
    page.getByText("Для всех (по умолчанию)", { exact: true }).locator("..").getByRole("button", { name: "Изменить" }).click();
  await openDefault();
  const dialog = page.locator("dialog[open]");
  await expect(dialog.locator('input[name="effectiveFrom"]')).toHaveValue(firstDay);
  await expect(dialog.getByText(/Посчитается с первого отчёта/)).toBeVisible();

  // Уже есть ненулевая ставка — по умолчанию сегодня, прошлое не пересчитывается
  const owner = await db.user.findUniqueOrThrow({ where: { login: "owner" }, select: { id: true } });
  await db.payRate.create({ data: { organizationId: org.id, percentBp: 4000, effectiveFrom: new Date(firstDay), createdById: owner.id } });
  await page.reload();
  await openDefault();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bishkek" }).format(new Date());
  await expect(page.locator('dialog[open] input[name="effectiveFrom"]')).toHaveValue(today);
  await expect(page.locator("dialog[open]").getByText("Дни до этой даты считаются по прежней ставке.")).toBeVisible();
  await db.payRate.deleteMany({ where: { organizationId: org.id } });
});

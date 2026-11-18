// Выплаты (TZ 12в, 12д Г): владелец выплачивает со страницы человека → у сотрудника светло-зелёная табличка →
// «Получил» / «Не получал» → владелец видит статус. Правка/удаление до «Получил», после — только админ.
// Больше остатка — с комментарием. Видимость «Моих денег» / «Моих выплат».
import { expect, test, type Page } from "@playwright/test";
import { acceptDialogs, confirmAppDialog, db, login, logout, orgId } from "./helpers";

// У владельца текущая точка — «Восток-5» (первая по алфавиту); Нурлан работает там
async function openNurlan(page: Page) {
  await page.goto("/payroll");
  await page.getByRole("link", { name: /Нурлан/ }).first().click();
  await expect(page.getByRole("heading", { name: "Нурлан" })).toBeVisible();
}

async function pay(page: Page, amount: string, comment?: string) {
  await page.getByRole("button", { name: "Выплатить" }).click();
  const dialog = page.locator("dialog[open]");
  await dialog.getByLabel("Сумма").fill(amount);
  if (comment) await dialog.getByLabel(/^Комментарий/).fill(comment);
  await dialog.getByRole("button", { name: "Отправить" }).click();
  await expect(dialog.getByText("Отправлено. Ждём подтверждения.")).toBeVisible();
  await dialog.getByRole("button", { name: "Назад" }).click();
}

const banner = (page: Page) => page.getByText("Тимур отправил(а) вам");

test.beforeAll(async () => {
  await db.payout.deleteMany();
  // Ставка «для всех» в «Восток-5»: у Нурлана есть заработок и остаток (без неё любая выплата — «больше остатка»)
  const east = await orgId("Восток-5");
  const owner = await db.user.findUniqueOrThrow({ where: { login: "owner" }, select: { id: true } });
  await db.payRate.deleteMany({ where: { organizationId: east } });
  await db.payRate.create({
    data: { organizationId: east, percentBp: 5000, effectiveFrom: new Date("2026-01-01"), createdById: owner.id },
  });
  await db.organization.updateMany({ data: { staffSeesBalance: true } });
  await db.membership.updateMany({ data: { seesBalance: null } });
});

test("выплата: владелец отправил → мастер «Получил» → у владельца «получено», изменить уже нельзя", async ({ page }) => {
  await login(page, "owner");
  await expect(page).toHaveURL(/\/stats/);
  await openNurlan(page);
  await pay(page, "5000");
  await expect(page.getByText("ждёт подтверждения").first()).toBeVisible();
  await logout(page);

  // У мастера на любом экране — табличка с суммой
  await login(page, "nurlan");
  await expect(page).toHaveURL(/\/report\/new/);
  await expect(banner(page)).toBeVisible();
  await expect(page.getByText(/^5\s000\s*сом$/).first()).toBeVisible();
  await page.goto("/reports");
  await expect(banner(page)).toBeVisible();
  await page.getByRole("button", { name: "Получил(а)" }).click();
  await expect(banner(page)).toHaveCount(0);

  // «Мои деньги»: выплата получена, ставки не видно
  await page.goto("/settings");
  await page.getByRole("link", { name: "Мои деньги" }).click();
  await expect(page.getByRole("heading", { name: "Мои деньги" })).toBeVisible();
  await expect(page.getByText("получено", { exact: true })).toBeVisible();
  await expect(page.getByText(/Ставка/)).toHaveCount(0);
  await logout(page);

  await login(page, "owner");
  await expect(page).toHaveURL(/\/stats/);
  await openNurlan(page);
  await expect(page.getByText("получено", { exact: true })).toBeVisible();
  await expect(page.getByText("Выплачено", { exact: true }).first()).toBeVisible();
  // Подтверждённую владелец не меняет — только админ
  await expect(page.getByText("Сотрудник подтвердил — изменить может только админ")).toBeVisible();
  await expect(page.getByRole("button", { name: "Изменить", exact: true })).toHaveCount(0);
});

test("выплата: мастер «Не получал» → у владельца отмечено красным", async ({ page }) => {
  await acceptDialogs(page);
  await login(page, "owner");
  await expect(page).toHaveURL(/\/stats/);
  await openNurlan(page);
  await pay(page, "1000");
  await logout(page);

  await login(page, "nurlan");
  await expect(page).toHaveURL(/\/report\/new/);
  await page.getByRole("button", { name: "Не получал(а)" }).click();
  await expect(banner(page)).toHaveCount(0);
  await logout(page);

  await login(page, "owner");
  await expect(page).toHaveURL(/\/stats/);
  await page.goto("/payroll");
  await expect(page.getByText("не подтвердил(а) выплату")).toBeVisible();
  await openNurlan(page);
  await expect(page.getByText("не получал(а)", { exact: true })).toBeVisible();
  const rejected = await db.payout.count({ where: { status: "REJECTED", organizationId: await orgId("Восток-5") } });
  expect(rejected).toBe(1);
});

test("владелец исправил сумму до «Получил» → у мастера новая сумма и уведомление; удалил → пропала", async ({ page }) => {
  await login(page, "owner");
  await expect(page).toHaveURL(/\/stats/);
  await openNurlan(page);
  await pay(page, "2000");

  // Ошибся нулём — исправляем на 200
  const row = page.locator("li").filter({ hasText: "ждёт подтверждения" }).filter({ hasText: /2\s000/ });
  await row.getByRole("button", { name: "Изменить" }).click();
  const dialog = page.locator("dialog[open]");
  await dialog.getByLabel("Сумма").fill("200");
  await dialog.getByRole("button", { name: "Сохранить" }).click();
  await expect(dialog.getByText(/Сохранено/)).toBeVisible();
  await dialog.getByRole("button", { name: "Назад" }).click();
  await expect(page.getByText(/изменено: Тимур/)).toBeVisible();
  await logout(page);

  await login(page, "nurlan");
  await expect(page).toHaveURL(/\/report\/new/);
  await expect(banner(page)).toBeVisible();
  await expect(page.getByText(/^200\s*сом$/).first()).toBeVisible();
  await page.goto("/notifications");
  await expect(page.getByText("Выплата изменена")).toBeVisible();
  await expect(page.getByText(/было 2\s000\s*сом, стало 200\s*сом/)).toBeVisible();
  await logout(page);

  // Удаляет — у мастера табличка пропадает
  await login(page, "owner");
  await expect(page).toHaveURL(/\/stats/);
  await openNurlan(page);
  await page.locator("li").filter({ hasText: "ждёт подтверждения" }).getByRole("button", { name: "Удалить" }).click();
  await confirmAppDialog(page, "Удалить");
  await expect(page.locator("li").filter({ hasText: "ждёт подтверждения" })).toHaveCount(0);
  await logout(page);

  await login(page, "nurlan");
  await expect(page).toHaveURL(/\/report\/new/);
  await expect(banner(page)).toHaveCount(0);
  expect(await db.payout.count({ where: { deletedAt: { not: null } } })).toBe(1);
});

test("больше остатка: предупреждение и обязательный комментарий", async ({ page }) => {
  await login(page, "owner");
  await expect(page).toHaveURL(/\/stats/);
  await openNurlan(page);
  await page.getByRole("button", { name: "Выплатить" }).click();
  const dialog = page.locator("dialog[open]");
  await dialog.getByLabel("Сумма").fill("9999999");
  await expect(dialog.getByText(/больше остатка на/)).toBeVisible();
  await expect(dialog.getByLabel("Комментарий (обязательно)")).toHaveAttribute("required", "");
  await dialog.getByLabel("Комментарий (обязательно)").fill("аванс");
  await dialog.getByRole("button", { name: "Отправить" }).click();
  await expect(dialog.getByText("Отправлено. Ждём подтверждения.")).toBeVisible();
  await dialog.getByRole("button", { name: "Назад" }).click();
  await expect(page.getByText("аванс")).toBeVisible();
});

test("админ меняет подтверждённую выплату → владельцу и мастеру уведомление", async ({ page }) => {
  await login(page, "admin");
  await expect(page).toHaveURL(/\/admin/);
  await page.goto("/admin/payouts?status=ACCEPTED");
  await expect(page.getByRole("heading", { name: "Выплаты" })).toBeVisible();
  const card = page.locator("div").filter({ hasText: /Нурлан/ }).filter({ has: page.getByRole("button", { name: "Изменить" }) }).last();
  await card.getByRole("button", { name: "Изменить" }).click();
  const dialog = page.locator("dialog[open]");
  await dialog.getByLabel("Сумма").fill("4500");
  await dialog.getByRole("button", { name: "Сохранить" }).click();
  await expect(dialog.getByText(/Сохранено/)).toBeVisible();
  await dialog.getByRole("button", { name: "Назад" }).click();
  // Подтверждённая остаётся подтверждённой
  expect(await db.payout.count({ where: { amount: 450000, status: "ACCEPTED" } })).toBe(1);
  await logout(page);

  await login(page, "owner");
  await expect(page).toHaveURL(/\/stats/);
  await page.goto("/notifications");
  await expect(page.getByText("Выплата изменена")).toBeVisible();
  await expect(page.getByText(/Сотрудник: Нурлан/)).toBeVisible();
});

test("владелец выключил «видят свои деньги» всем → у мастера только «Мои выплаты»; включил одному → «Мои деньги»", async ({ page }) => {
  await login(page, "owner");
  await expect(page).toHaveURL(/\/stats/);
  await page.goto("/payroll");
  await page.getByRole("radio", { name: "Не видят" }).click();
  await expect(page.getByRole("radio", { name: "Не видят" })).toHaveAttribute("aria-checked", "true");
  await logout(page);

  await login(page, "nurlan");
  await expect(page).toHaveURL(/\/report\/new/);
  await page.goto("/settings");
  await expect(page.getByRole("link", { name: "Мои деньги" })).toHaveCount(0);
  await page.getByRole("link", { name: "Мои выплаты" }).click();
  // Список выплат виден, заработка и остатка — нет
  await expect(page.getByRole("heading", { name: "Мои выплаты" })).toBeVisible();
  await expect(page.getByText("получено", { exact: true })).toBeVisible();
  await expect(page.getByText(/Осталось получить|Заработано/)).toHaveCount(0);
  await logout(page);

  await login(page, "owner");
  await expect(page).toHaveURL(/\/stats/);
  await openNurlan(page);
  await page.getByRole("radio", { name: "Показывать", exact: true }).click();
  await expect(page.getByRole("radio", { name: "Показывать", exact: true })).toHaveAttribute("aria-checked", "true");
  await logout(page);

  await login(page, "nurlan");
  await expect(page).toHaveURL(/\/report\/new/);
  await page.goto("/settings");
  await expect(page.getByRole("link", { name: "Мои деньги" })).toBeVisible();
});

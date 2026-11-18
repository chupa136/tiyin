// Выплаты (TZ 12в): владелец выплачивает со страницы человека → у сотрудника зелёная табличка →
// «Получил» / «Не получал» → владелец видит статус. Плюс видимость «Моих денег».
import { expect, test, type Page } from "@playwright/test";
import { acceptDialogs, db, login, logout, orgId } from "./helpers";

// У владельца текущая точка — «Восток-5» (первая по алфавиту); Нурлан работает там
async function openNurlan(page: Page) {
  await page.goto("/payroll");
  await page.getByRole("link", { name: /Нурлан/ }).first().click();
  await expect(page.getByRole("heading", { name: "Нурлан" })).toBeVisible();
}

async function pay(page: Page, amount: string) {
  await page.getByRole("button", { name: "Выплатить" }).click();
  const dialog = page.locator("dialog[open]");
  await dialog.getByLabel("Сумма").fill(amount);
  await dialog.getByRole("button", { name: "Отправить" }).click();
  await expect(dialog.getByText("Отправлено. Ждём подтверждения.")).toBeVisible();
  await dialog.getByRole("button", { name: "Назад" }).click();
}

test.beforeAll(async () => {
  await db.payout.deleteMany();
  await db.organization.updateMany({ data: { staffSeesBalance: true } });
  await db.membership.updateMany({ data: { seesBalance: null } });
});

test("выплата: владелец отправил → мастер «Получил» → у владельца «получено»", async ({ page }) => {
  await login(page, "owner");
  await expect(page).toHaveURL(/\/stats/);
  await openNurlan(page);
  await pay(page, "5000");
  await expect(page.getByText("ждёт подтверждения").first()).toBeVisible();
  await logout(page);

  // У мастера на любом экране — зелёная табличка
  await login(page, "nurlan");
  await expect(page).toHaveURL(/\/report\/new/);
  await expect(page.getByText(/Тимур отправил\(а\) вам 5\s000\s*сом/)).toBeVisible();
  await page.goto("/reports");
  await expect(page.getByText(/Тимур отправил\(а\) вам/)).toBeVisible();
  await page.getByRole("button", { name: "Получил(а)" }).click();
  await expect(page.getByText(/Тимур отправил\(а\) вам/)).toHaveCount(0);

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
  await expect(page.getByText("Получено", { exact: true })).toBeVisible();
});

test("выплата: мастер «Не получал» → у владельца отмечено красным", async ({ page }) => {
  acceptDialogs(page);
  await login(page, "owner");
  await expect(page).toHaveURL(/\/stats/);
  await openNurlan(page);
  await pay(page, "1000");
  await logout(page);

  await login(page, "nurlan");
  await expect(page).toHaveURL(/\/report\/new/);
  await page.getByRole("button", { name: "Не получал(а)" }).click();
  await expect(page.getByText(/Тимур отправил\(а\) вам/)).toHaveCount(0);
  await logout(page);

  await login(page, "owner");
  await expect(page).toHaveURL(/\/stats/);
  await page.goto("/payroll");
  await expect(page.getByText("не подтвердил(а) выплату")).toBeVisible();
  await openNurlan(page);
  await expect(page.getByText("не получал(а)", { exact: true })).toBeVisible();
  // В базе — ничего не удалено, статус REJECTED
  const rejected = await db.payout.count({ where: { status: "REJECTED", organizationId: await orgId("Восток-5") } });
  expect(rejected).toBe(1);
});

test("владелец выключил «видят свои деньги» всем → у мастера нет; включил одному → есть", async ({ page }) => {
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
  await page.goto("/my-pay");
  await expect(page.getByText("Нет доступа")).toBeVisible();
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

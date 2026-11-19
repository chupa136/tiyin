// Уведомления: прочитанное перестаёт быть «Новым» (TZ 12е Ж8) и выплата приходит сама (Ж7).
import { expect, test, type Page } from "@playwright/test";
import { db, login, userId } from "./helpers";

async function send(to: string, title: string) {
  const [admin, user] = await Promise.all([userId("admin"), userId(to)]);
  await db.notification.create({
    data: { title, body: "текст", audience: "тест", createdById: admin, recipients: { create: { userId: user } } },
  });
}

const card = (page: Page, title: string) => page.locator("li", { hasText: title });

test("Ж8: открыл уведомления, ушёл и вернулся — старое уже не «Новое», новое — «Новое», колокольчик гаснет", async ({ page }) => {
  await login(page, "erlan");
  await expect(page).toHaveURL(/\/report\/new/);
  await send("erlan", "Первое Ж8");
  await page.waitForTimeout(4_500); // переходы проверяют сервер не чаще раза в 4 с
  await page.getByRole("link", { name: "Мои" }).click();
  await page.getByRole("link", { name: /Непрочитанных: 1/ }).click();
  await expect(page).toHaveURL(/\/notifications/);
  await expect(card(page, "Первое Ж8").getByText("Новое", { exact: true })).toBeVisible();

  // Ушёл (клиентский переход), пришло второе, вернулся через колокольчик
  await page.getByRole("link", { name: "Мои" }).click();
  await expect(page).toHaveURL(/\/reports/);
  await send("erlan", "Второе Ж8");
  await page.waitForTimeout(4_500);
  await page.getByRole("link", { name: "Итоги" }).click();
  await page.getByRole("link", { name: /Непрочитанных: 1/ }).click();
  await expect(page).toHaveURL(/\/notifications/);
  await expect(card(page, "Второе Ж8").getByText("Новое", { exact: true })).toBeVisible();
  await expect(card(page, "Первое Ж8").getByText("Новое", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Непрочитанных/ })).toHaveCount(0);

  // На сервере прочитаны оба
  const erlan = await userId("erlan");
  await expect.poll(() => db.notificationRecipient.count({ where: { userId: erlan, readAt: null } })).toBe(0);
});

test("Ж7: владелец отправил выплату → у открытого телефона мастера без нажатий колокольчик и табличка", async ({ page, browser }) => {
  await db.payout.deleteMany({ where: { comment: "аванс Ж7" } });
  await page.clock.install();
  await login(page, "nurlan");
  await expect(page).toHaveURL(/\/report\/new/);
  await page.getByRole("link", { name: "Мои" }).click();
  await expect(page).toHaveURL(/\/reports/);
  await expect(page.getByText("Тимур отправил(а) вам")).toHaveCount(0);

  // Владелец — на своём телефоне (отдельный браузер)
  const ownerCtx = await browser.newContext();
  const owner = await ownerCtx.newPage();
  await login(owner, "owner");
  await expect(owner).toHaveURL(/\/stats/);
  await owner.goto("/payroll");
  await owner.getByRole("link", { name: /Нурлан/ }).first().click();
  await owner.getByRole("button", { name: "Выплатить" }).click();
  const dialog = owner.locator("dialog[open]");
  await dialog.getByLabel("Сумма").fill("700");
  await dialog.getByLabel(/^Комментарий/).fill("аванс Ж7");
  await dialog.getByRole("button", { name: "Отправить" }).click();
  await expect(dialog.getByText("Отправлено. Ждём подтверждения.")).toBeVisible();
  await ownerCtx.close();

  // Мастер ничего не нажимает: прошло полминуты — приложение само спросило сервер
  await page.clock.fastForward("00:30");
  await expect(page.getByText("Тимур отправил(а) вам")).toBeVisible();
  await expect(page.getByRole("link", { name: /Уведомления\. Непрочитанных: \d+/ })).toBeVisible();
  await expect(page).toHaveURL(/\/reports/);

  // В колокольчике — «Новая выплата» зелёным; комментарий отдельной строкой (Ж10)
  await page.goto("/notifications");
  const item = page.locator('li[data-kind="payout_new"]').first();
  await expect(item).toContainText("Новая выплата");
  await expect(item.getByText("Комментарий: аванс Ж7", { exact: true })).toBeVisible();
  // Убрать за собой: следующие тесты выплат считают выплаты и уведомления с нуля
  await db.payout.deleteMany({ where: { comment: "аванс Ж7" } });
  await db.notification.deleteMany({ where: { kind: "payout_new" } });
});

test("Ж10: уведомления о выплатах — цвет по смыслу, «Сотрудник: …» отдельной строкой", async ({ page }) => {
  const [admin, owner] = await Promise.all([userId("admin"), userId("owner")]);
  // audience «тест Ж10» — чтобы убрать за собой (тесты выплат ищут «Выплата изменена» у владельца)
  const make = (kind: string, title: string, body: string) =>
    db.notification.create({
      data: { title, body, kind, system: true, audience: "тест Ж10", createdById: admin, recipients: { create: { userId: owner } } },
    });
  await make("payout_changed", "Выплата изменена", "Сотрудник: Дамир\nАдмин изменил(а) выплату: было 190 000 сом, стало 192 000 сом.\nКомментарий: с след месяца");
  await make("payout_deleted", "Выплата удалена", "Сотрудник: Дамир\nАдмин удалил(а) выплату 5 000 сом.");
  await login(page, "owner");
  await expect(page).toHaveURL(/\/stats/);
  await page.goto("/notifications");

  const changed = page.locator('li[data-kind="payout_changed"]').first();
  // Три строки — три абзаца: имя сотрудника не сливается с «Админ изменил(а)»
  await expect(changed.locator("p")).toHaveText([
    "Сотрудник: Дамир",
    "Админ изменил(а) выплату: было 190 000 сом, стало 192 000 сом.",
    "Комментарий: с след месяца",
  ]);
  // Цвет: изменена — синий (info), удалена — красный (danger)
  await expect(changed.locator("span.text-info").first()).toBeVisible();
  await expect(page.locator('li[data-kind="payout_deleted"] span.text-danger').first()).toBeVisible();
  // Узкий экран: ничего не вылезает за ширину
  const width = page.viewportSize()!.width;
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);

  // «Прочитать все» — кнопка видна, пока есть «Новое», и снимает отметки
  await page.getByRole("button", { name: "Прочитать все" }).click();
  await expect(page.getByText("Новое", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Прочитать все" })).toHaveCount(0);
});

test.afterEach(async () => {
  await db.notification.deleteMany({ where: { audience: "тест Ж10" } });
});

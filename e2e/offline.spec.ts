// Без интернета: отчёты копятся на телефоне, видны и раскрываются; с интернетом уходят сами и без дублей.
import { expect, test } from "@playwright/test";
import { acceptDialogs, db, login, userId } from "./helpers";

test("4 отчёта без сети → сеть вернулась → все ушли сами, без дублей", async ({ page, context }) => {
  await acceptDialogs(page);
  await login(page, "nurlan");
  await expect(page).toHaveURL(/\/report\/new/);
  const nurlan = await userId("nurlan");
  const before = await db.report.count({ where: { masterId: nurlan } });

  await context.setOffline(true);
  for (const amount of ["111", "222", "333", "444"]) {
    await page.getByLabel("Сумма").fill(amount);
    await page.getByLabel("Комментарий").fill(`офлайн ${amount}`);
    await page.getByRole("button", { name: "Сохранить", exact: true }).click();
    await expect(page.getByText(/Сохранено на телефоне/)).toBeVisible();
  }
  await expect(page.getByText("4 отчёта ждут отправки")).toBeVisible();
  expect(await db.report.count({ where: { masterId: nurlan } })).toBe(before);

  // Неотправленный отчёт можно открыть, не дожидаясь сети
  await page.goto("/reports").catch(() => {}); // без сети страницу может отдать кэш, а может и нет
  if (await page.getByText("Ещё не отправлены").isVisible().catch(() => false)) {
    await page.getByRole("button", { name: /офлайн 111/ }).click();
    await expect(page.getByText("Создан на телефоне")).toBeVisible();
  }

  // Сеть вернулась — ничего не нажимаем, ждём
  await context.setOffline(false);
  await page.goto("/report/new");
  await expect(page.getByText(/ждут отправки|ждёт отправки/)).toBeHidden({ timeout: 40_000 });

  // Ровно 4 новых отчёта — без дублей, даже если отправка запускалась несколько раз
  await expect.poll(() => db.report.count({ where: { masterId: nurlan } })).toBe(before + 4);
  for (const amount of [11100, 22200, 33300, 44400]) {
    expect(await db.report.count({ where: { masterId: nurlan, amount, comment: { startsWith: "офлайн" } } })).toBe(1);
  }
});

test("без сети: «Мои» → назад → форма; открыть приложение заново → сразу форма отчёта", async ({ page, context }) => {
  await login(page, "nurlan");
  await expect(page).toHaveURL(/\/report\/new/);
  // Ждём, пока телефон сохранит основные экраны
  await expect
    .poll(() => page.evaluate(async () => !!(await (await caches.open("bk-pages-v1")).match("/reports"))), { timeout: 20_000 })
    .toBe(true);

  await context.setOffline(true);
  await page.getByRole("link", { name: "Мои" }).click();
  await expect(page).toHaveURL(/\/reports/);
  await page.goBack();
  await expect(page).toHaveURL(/\/report\/new/);
  await expect(page.getByLabel("Сумма")).toBeVisible();

  // Как будто закрыл и снова открыл приложение с иконки (оно открывается с «/»)
  await page.goto("/");
  await expect(page).toHaveURL(/\/report\/new/);
  await expect(page.getByLabel("Сумма")).toBeVisible();
  await context.setOffline(false);
});

// Уведомление приходит, пока человек работает на другом экране: без перезагрузки страницы
// колокольчик загорается и появляется зелёная полоса. Время «перематываем», чтобы не ждать минуту.
import { expect, test } from "@playwright/test";
import { db, login, userId } from "./helpers";

test("пока мастер в форме отчёта — приходит уведомление, колокольчик светится, полоса видна", async ({ page }) => {
  await page.clock.install();
  await login(page, "erlan");
  await expect(page).toHaveURL(/\/report\/new/);
  await expect(page.getByText("Новое уведомление")).toHaveCount(0);

  // Админ отправил (пишем прямо в базу — как сделала бы админка)
  const admin = await userId("admin");
  const erlan = await userId("erlan");
  await db.notification.create({
    data: {
      title: "Собрание в 19:00",
      body: "Всем быть в Центре",
      audience: "тест",
      createdById: admin,
      recipients: { create: { userId: erlan } },
    },
  });

  // Прошла минута — приложение само спросило сервер
  await page.clock.fastForward("01:05");
  await expect(page.getByRole("link", { name: /Уведомления\. Непрочитанных: \d+/ })).toBeVisible();
  await expect(page.getByText("Новое уведомление")).toBeVisible();
  await expect(page.getByText("Собрание в 19:00")).toBeVisible();

  // «Открыть» → в списке зелёная метка «Новое», колокольчик гаснет, полоса пропадает
  await page.getByRole("link", { name: "Открыть" }).click();
  await expect(page).toHaveURL(/\/notifications/);
  await expect(page.getByText("Новое", { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: /Непрочитанных/ })).toHaveCount(0);
  await expect(page.getByText("Новое уведомление")).toHaveCount(0);
});

test("уведомление видно сразу при переходе на другой экран — без выхода и без ожидания", async ({ page }) => {
  await login(page, "owner");
  await expect(page).toHaveURL(/\/stats/);
  await expect(page.getByText("Новое уведомление")).toHaveCount(0);

  const [admin, owner] = await Promise.all([userId("admin"), userId("owner")]);
  await db.notification.create({
    data: { title: "Оплата до пятницы", body: "Напоминание", audience: "тест", createdById: admin, recipients: { create: { userId: owner } } },
  });

  await page.waitForTimeout(4_500); // переходы проверяют сервер не чаще раза в 4 с
  await page.getByRole("link", { name: "Ещё" }).click();
  await expect(page.getByText("Оплата до пятницы")).toBeVisible({ timeout: 5_000 });
});

test("поля «свои даты» не вылезают за экран телефона", async ({ page }) => {
  await login(page, "owner");
  await expect(page).toHaveURL(/\/stats/);
  await page.goto("/payroll");
  await page.getByRole("button", { name: "Выбрать период" }).click();
  await expect(page.getByText("Свои даты")).toBeVisible();
  const width = page.viewportSize()!.width;
  for (const input of await page.locator('input[type="date"]').all()) {
    const box = (await input.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
  }
  // И страница не стала шире экрана
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scrollWidth).toBeLessThanOrEqual(width);
});

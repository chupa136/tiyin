// Книга жалоб и предложений (TZ 12г): мастер пишет → админ видит, ставит статус и отвечает → мастер видит ответ.
import { expect, test } from "@playwright/test";
import { db, login, logout } from "./helpers";

test("мастер пишет предложение → админ отвечает → ответ у мастера", async ({ page }) => {
  await db.feedback.deleteMany();
  await login(page, "erlan");
  await expect(page).toHaveURL(/\/report\/new/);
  await page.goto("/settings");
  await page.getByRole("link", { name: "Жалобы и предложения" }).click();
  await page.getByRole("textbox", { name: "Жалобы и предложения" }).fill("Хочу видеть итог за неделю на главной");
  await page.getByRole("button", { name: "Отправить" }).click();
  await expect(page.getByText("Спасибо! Сообщение отправлено.")).toBeVisible();
  await expect(page.getByText("новое", { exact: true })).toBeVisible();
  await logout(page);

  await login(page, "admin");
  await expect(page).toHaveURL(/\/admin/);
  await expect(page.getByText("Новых отзывов")).toBeVisible();
  await page.getByRole("link", { name: "Отзывы" }).first().click();
  await expect(page.getByText("Хочу видеть итог за неделю на главной")).toBeVisible();
  await expect(page.getByText("Эрлан @erlan")).toBeVisible();
  await page.getByRole("radio", { name: "сделано" }).click();
  await page.getByRole("textbox", { name: "Ответ автору" }).fill("Сделали, обновите приложение");
  await page.getByRole("button", { name: "Сохранить" }).click();
  await expect(page.getByText("Сохранено")).toBeVisible();
  await logout(page);

  await login(page, "erlan");
  await expect(page).toHaveURL(/\/report\/new/);
  await expect(page.getByRole("link", { name: /Непрочитанных: \d+/ })).toBeVisible();
  await page.goto("/feedback");
  await expect(page.getByText("сделано", { exact: true })).toBeVisible();
  await expect(page.getByText("Сделали, обновите приложение")).toBeVisible();
  // Ответ пришёл и в колокольчик; прочитать — следующие тесты считают непрочитанные с нуля
  await page.goto("/notifications");
  await expect(page.getByText("Ответ на ваше сообщение")).toBeVisible();
  await expect(page.getByRole("link", { name: /Непрочитанных/ })).toHaveCount(0);
});

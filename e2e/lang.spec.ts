// Языки (TZ 12б): переключить в «Ещё» → интерфейс на кыргызском → выход, «другой телефон» (без cookie) →
// после входа язык тот же (хранится в аккаунте). На экране входа — свой маленький переключатель.
import { expect, test } from "@playwright/test";
import { db, login, PASSWORD } from "./helpers";

test.afterAll(async () => {
  await db.user.updateMany({ data: { lang: "ru" } });
});

test("кыргызский сохраняется в аккаунте и после входа на другом телефоне", async ({ page, context }) => {
  await login(page, "erlan");
  await expect(page).toHaveURL(/\/report\/new/);
  await page.goto("/settings");
  await page.getByRole("radio", { name: "Кыргызча" }).click();
  // Страница перезагрузилась уже на кыргызском
  await expect(page.getByRole("heading", { name: "Дагы" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "ky");
  await expect(page.getByRole("link", { name: "Жаңы" })).toBeVisible();
  // Адрес не изменился — язык подставляется незаметно
  await expect(page).toHaveURL(/\/settings$/);

  // «Другой телефон»: ни сессии, ни cookie языка. Сначала уйти со страницы — иначе ответ на её фоновый
  // запрос (опрос уведомлений) придёт после очистки и вернёт cookie сессии (proxy её продлевает)
  await page.goto("about:blank");
  await context.clearCookies();
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Вход" })).toBeVisible();
  await login(page, "erlan");
  await expect(page).toHaveURL(/\/report\/new/);
  await expect(page.getByRole("heading", { name: "Жаңы отчёт" })).toBeVisible();
  await expect(page.getByText("Сумма")).toBeVisible();

  // Вернуть русский
  await page.goto("/settings");
  await page.getByRole("radio", { name: "Русский" }).click();
  await expect(page.getByRole("heading", { name: "Ещё" })).toBeVisible();
});

test("на экране входа можно выбрать English до входа", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("radio", { name: "English" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await page.getByLabel("Login").fill("nurlan");
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  // У Нурлана в аккаунте русский — после входа язык из аккаунта
  await expect(page).toHaveURL(/\/report\/new/);
  await expect(page.getByRole("heading", { name: "Новый отчёт" })).toBeVisible();
});

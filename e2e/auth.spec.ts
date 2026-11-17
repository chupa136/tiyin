// Вход, блокировка, куда попадает каждая роль, выход.
import { expect, test } from "@playwright/test";
import { login, logout } from "./helpers";

test("мастер после входа попадает на «Новый отчёт»", async ({ page }) => {
  await login(page, "erlan");
  await expect(page).toHaveURL(/\/report\/new/);
  await expect(page.getByRole("heading", { name: "Новый отчёт" })).toBeVisible();
});

test("управляющий после входа попадает в «Итоги»", async ({ page }) => {
  await login(page, "manager");
  await expect(page).toHaveURL(/\/stats/);
});

test("неверный пароль: одинаковое сообщение, после 5 попыток — блокировка", async ({ page }) => {
  await login(page, "bakyt", "wrong-1");
  await expect(page.getByText("Неверный логин или пароль")).toBeVisible();

  // Несуществующий логин — то же сообщение (не раскрываем, есть ли такой человек)
  await login(page, "no_such_user", "whatever");
  await expect(page.getByText("Неверный логин или пароль")).toBeVisible();

  for (let i = 2; i <= 5; i++) await login(page, "bakyt", `wrong-${i}`);
  await expect(page.getByText(/Слишком много попыток/)).toBeVisible();

  // Даже верный пароль теперь не пускает
  await login(page, "bakyt");
  await expect(page.getByText(/Слишком много попыток/)).toBeVisible();
});

test("выход: после выхода приложение снова просит войти", async ({ page }) => {
  await login(page, "erlan");
  await expect(page).toHaveURL(/\/report\/new/);
  await logout(page);
  await page.goto("/reports");
  await expect(page).toHaveURL(/\/login/);
});

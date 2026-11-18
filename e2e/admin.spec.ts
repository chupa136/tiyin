// Админ с нуля заводит барбершоп → владелец входит, меняет временный пароль → создаёт мастера → мастер входит.
import { expect, test, type Page } from "@playwright/test";
import { login, logout } from "./helpers";

/** Логин и пароль из зелёного блока «показывается один раз». */
async function readCredentials(page: Page): Promise<{ login: string; password: string }> {
  const text = (await page.locator(".font-mono").first().innerText()).trim();
  const [loginName, password] = text.split(" / ");
  return { login: loginName, password };
}

/** Первая смена: временный пароль второй раз не спрашивают — только новый и повтор. */
async function changeTempPassword(page: Page, next: string) {
  await expect(page).toHaveURL(/\/settings\/password/);
  await expect(page.getByRole("textbox", { name: /^Новый пароль/ })).toBeVisible();
  await expect(page.getByLabel("Текущий пароль")).toHaveCount(0);
  await page.getByRole("textbox", { name: /^Новый пароль/ }).fill(next);
  await page.getByLabel("Повторите новый пароль").fill(next);
  await page.getByRole("button", { name: "Сохранить" }).click();
}

test("новый барбершоп от админа до первого мастера", async ({ page }) => {
  const suffix = Date.now().toString(36).slice(-5);
  const ownerLogin = `own_${suffix}`;
  const masterLogin = `mas_${suffix}`;

  // Админ
  await login(page, "admin");
  await expect(page).toHaveURL(/\/admin/);
  await page.getByRole("button", { name: /Новый барбершоп/ }).click();
  await page.getByLabel("Название барбершопа").fill(`Тест ${suffix}`);
  await page.getByLabel("Название первой точки").fill("Главная");
  await page.getByLabel("Имя владельца").fill("Тест Владелец");
  await page.getByLabel("Логин владельца").fill(ownerLogin);
  await page.getByRole("button", { name: "Создать барбершоп" }).click();
  await expect(page.getByText("Барбершоп создан")).toBeVisible();
  const owner = await readCredentials(page);
  expect(owner.login).toBe(ownerLogin);
  await page.keyboard.press("Escape");
  await logout(page);

  // Владелец: временный пароль → обязан сменить → после смены попадает в «Итоги»
  await login(page, ownerLogin, owner.password);
  await changeTempPassword(page, "owner-pass-1");
  await expect(page).toHaveURL(/\/stats/, { timeout: 15_000 });

  // Владелец создаёт мастера и сам вписывает ему временный пароль (сначала слишком короткий)
  await page.goto("/team");
  await page.getByLabel("Имя").first().fill("Тест Мастер");
  await page.getByLabel("Логин").first().fill(masterLogin);
  // Короткий пароль браузер не даёт отправить — имя и логин остаются на месте
  await page.getByLabel("Временный пароль").fill("123");
  await page.getByRole("button", { name: "Создать" }).click();
  expect(await page.getByLabel("Временный пароль").evaluate((el: HTMLInputElement) => el.validity.tooShort)).toBe(true);
  await expect(page.getByLabel("Логин").first()).toHaveValue(masterLogin);
  await page.getByLabel("Временный пароль").fill("kamil2026");
  await page.getByRole("button", { name: "Создать" }).click();
  await expect(page.getByText("Сотрудник создан")).toBeVisible();
  const master = await readCredentials(page);
  expect(master.password).toBe("kamil2026");
  await logout(page);

  // Мастер: вошёл по паролю от владельца → только новый пароль и повтор → «Новый отчёт»
  await login(page, masterLogin, "kamil2026");
  await changeTempPassword(page, "master-pass-1");
  await expect(page).toHaveURL(/\/report\/new/, { timeout: 15_000 });
});

test("не-админ в админку не попадает", async ({ page }) => {
  await login(page, "owner");
  await expect(page).toHaveURL(/\/stats/);
  await page.goto("/admin");
  await expect(page).not.toHaveURL(/\/admin/);
});

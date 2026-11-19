// Общие шаги для браузерных тестов.
import { expect, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import sharp from "sharp";

export const PASSWORD = "demo123"; // пароль всех пользователей сида

// Тестовая база — та же, что у сервера тестов (scripts/e2e-server.mjs)
export const db = new PrismaClient({
  datasourceUrl: `postgresql://barber:barber_local_dev@localhost:5433/barber_kassa_e2e?schema=public`,
});

/** Вход через форму, как человек. */
const pickHandled = new WeakSet<Page>();

/**
 * «Выберите точку» в начале дня (TZ 12е Ж6) появляется у тех, кто в 2+ точках.
 * Тесты рассчитаны на последнюю точку — она в окне первая, её и нажимаем.
 * Сам выбор проверяет e2e/org-pick.spec.ts (там обработчик не ставится).
 */
export async function autoPickOrg(page: Page) {
  if (pickHandled.has(page)) return;
  pickHandled.add(page);
  await page.addLocatorHandler(page.locator("[data-org-pick]"), async (d) => {
    await d.getByRole("button").first().click();
    await d.waitFor({ state: "detached" });
  });
}

export async function login(page: Page, loginName: string, password = PASSWORD, { pickOrg = true } = {}) {
  if (pickOrg) await autoPickOrg(page);
  await page.goto("/login");
  await page.getByLabel("Логин").fill(loginName);
  await page.getByLabel("Пароль", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Войти" }).click();
}

/** Выход через меню «Ещё». */
export async function logout(page: Page) {
  await page.goto("/settings");
  await page.getByRole("button", { name: "Выйти" }).click();
  await expect(page).toHaveURL(/\/login/);
}

/**
 * Окна «Да / Отмена» («Сохранить без фото?», «Точно 150 000 сом?») — соглашаемся.
 * С TZ 12д это окно приложения (src/components/app-dialog.tsx), а не системный confirm():
 * как только оно появилось — нажимаем главную кнопку.
 */
export async function acceptDialogs(page: Page) {
  page.on("dialog", (d) => void d.accept());
  await page.addLocatorHandler(page.locator("dialog[data-app-dialog][open]"), async (d) => {
    await d.locator('button[type="submit"]').click();
  });
}

/** Нажать главную кнопку в окне приложения «Да / Отмена». */
export async function confirmAppDialog(page: Page, button?: string | RegExp) {
  const d = page.locator("dialog[data-app-dialog][open]");
  await expect(d).toBeVisible();
  if (button) await d.getByRole("button", { name: button }).click();
  else await d.locator('button[type="submit"]').click();
  await expect(d).toHaveCount(0);
}

/** Большое «фото чека» как с камеры телефона (4000×3000, несколько МБ) — проверить сжатие. */
export async function bigPhoto(): Promise<Buffer> {
  const w = 4000;
  const h = 3000;
  // Шум, а не однотонная заливка: такой JPEG весит как настоящее фото
  const raw = Buffer.alloc(w * h * 3);
  for (let i = 0; i < raw.length; i++) raw[i] = (i * 2654435761) >>> 24;
  return sharp(raw, { raw: { width: w, height: h, channels: 3 } }).jpeg({ quality: 95 }).toBuffer();
}

export async function userId(loginName: string) {
  return (await db.user.findUniqueOrThrow({ where: { login: loginName }, select: { id: true } })).id;
}

export async function orgId(name: string) {
  return (await db.organization.findFirstOrThrow({ where: { name }, select: { id: true } })).id;
}

// Мастер: быстрая кнопка, отчёт с фото (сжатие), видит отчёт в «Мои», чужое недоступно.
import { expect, test } from "@playwright/test";
import { acceptDialogs, bigPhoto, db, login, orgId, userId } from "./helpers";

test("быстрая кнопка → отчёт с фото: фото сжато, отчёт на сервере", async ({ page }) => {
  await acceptDialogs(page);
  await login(page, "erlan");
  await expect(page).toHaveURL(/\/report\/new/);

  // Своя быстрая кнопка
  await page.getByRole("link", { name: "Быстрые" }).click();
  await page.getByLabel("Название").fill("Борода");
  await page.getByLabel("Цена").fill("300");
  await page.getByRole("button", { name: "Добавить" }).click();
  await expect(page.getByText(/300\s*сом/).first()).toBeVisible(); // в суммах неразрывный пробел

  // Форма: нажатие на кнопку заполняет сумму и комментарий
  await page.getByRole("link", { name: "Новый" }).click();
  await page.getByRole("button", { name: /Борода · 300 сом/ }).click();
  await expect(page.getByLabel("Сумма")).toHaveValue("300");
  await expect(page.getByLabel("Комментарий")).toHaveValue("Борода");

  // Фото «с камеры» на несколько МБ
  const photo = await bigPhoto();
  expect(photo.length).toBeGreaterThan(2 * 1024 * 1024);
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Галерея" }).click();
  await (await chooser).setFiles({ name: "receipt.jpg", mimeType: "image/jpeg", buffer: photo });
  await expect(page.getByText(/\d+ КБ/)).toBeVisible();

  await page.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(page.getByText(/Отчёт сохранён: 300\s*сом/)).toBeVisible({ timeout: 20_000 });

  // В базе: отчёт с фото; файл фото ≤ 300 КБ
  const erlan = await userId("erlan");
  const report = await db.report.findFirstOrThrow({
    where: { masterId: erlan, comment: "Борода", amount: 30000 },
    orderBy: { serverReceivedAt: "desc" },
  });
  expect(report.photoPath).toBeTruthy();
  const res = await page.request.get(`/api/photos/${report.id}`);
  expect(res.status()).toBe(200);
  expect((await res.body()).length).toBeLessThanOrEqual(300 * 1024);

  // Отчёт виден в «Мои»
  await page.getByRole("link", { name: "Мои" }).click();
  await expect(page.getByText("Борода").first()).toBeVisible();
});

test("мастер не открывает чужое: команду, выгрузку, чужое фото", async ({ page }) => {
  await login(page, "erlan");
  await expect(page).toHaveURL(/\/report\/new/);

  await page.goto("/team");
  await expect(page).not.toHaveURL(/\/team/);

  const center = await orgId("Центр");
  expect((await page.request.get(`/api/export?org=${center}`)).status()).toBe(404);

  // Фото отчёта другого мастера
  const damir = await userId("damir");
  const other = await db.report.findFirst({ where: { masterId: damir } });
  if (other) expect((await page.request.get(`/api/photos/${other.id}`)).status()).toBe(404);
});

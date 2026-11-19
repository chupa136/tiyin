// Ж11: в меню админки у «Отзывов» — кружок с числом новых, обновляется сам, больше 99 — «99+».
import { expect, test } from "@playwright/test";
import { db, login, userId } from "./helpers";

const PREFIX = "Ж11 тест";

test("счётчик новых отзывов в меню админки обновляется сам", async ({ page }) => {
  await db.feedback.deleteMany({ where: { text: { startsWith: PREFIX } } });
  await db.feedback.updateMany({ where: { status: "NEW" }, data: { status: "ACCEPTED" } });
  const erlan = await userId("erlan");
  const add = (n: number) =>
    db.feedback.createMany({ data: Array.from({ length: n }, (_, i) => ({ userId: erlan, text: `${PREFIX} ${i}` })) });

  await add(2);
  await page.clock.install();
  await login(page, "admin");
  await expect(page).toHaveURL(/\/admin/);
  await expect(page.getByRole("link", { name: "Отзывы. Новых: 2" })).toBeVisible();

  // Пришёл ещё один — без перезагрузки, после опроса
  await add(1);
  await page.clock.fastForward("00:25");
  await expect(page.getByRole("link", { name: "Отзывы. Новых: 3" })).toBeVisible();

  // Больше 99 — «99+»
  await add(120);
  await page.clock.fastForward("00:25");
  await expect(page.getByRole("link", { name: "Отзывы. Новых: 123" })).toContainText("99+");

  // Разобрали все — кружка нет
  await db.feedback.updateMany({ where: { text: { startsWith: PREFIX } }, data: { status: "DONE" } });
  await page.clock.fastForward("00:25");
  await expect(page.getByRole("link", { name: "Отзывы", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: /Новых:/ })).toHaveCount(0);

  await db.feedback.deleteMany({ where: { text: { startsWith: PREFIX } } });
});

// Человек в двух точках (TZ 12е):
// Ж1 — выплата из другой точки видна в «Моих деньгах» (чипы точек), табличка пишет точку;
// Ж2 — владелец получает уведомление об ответе;
// Ж6 — «Выберите точку» раз в день, закрыть без выбора нельзя.
import { expect, test } from "@playwright/test";
import { dayToDbDate } from "../src/lib/dates";
import { orgPickDay } from "../src/lib/org-pick";
import { db, login, logout, orgId } from "./helpers";

// Дамир — мастер в «Центре» и «Восток-5» (prisma/seed.ts)
async function setDamir(lastOrg: string, picked: boolean) {
  await db.user.update({
    where: { login: "damir" },
    data: { lastOrganizationId: await orgId(lastOrg), orgPickedOn: picked ? dayToDbDate(orgPickDay()) : null },
  });
}

test.beforeAll(async () => {
  await db.payout.deleteMany();
  await db.organization.updateMany({ data: { staffSeesBalance: true } });
  await db.membership.updateMany({ data: { seesBalance: null } });
});

test("Ж1, Ж2: выплата из другой точки — видна в «Моих деньгах», владелец узнаёт об ответе", async ({ page }) => {
  // Владелец платит из «Восток-5» (его текущая точка), а у Дамира текущая — «Центр»
  await setDamir("Центр", true);
  await login(page, "owner");
  await expect(page).toHaveURL(/\/stats/);
  await page.goto("/payroll");
  await page.getByRole("link", { name: /Дамир/ }).first().click();
  await page.getByRole("button", { name: "Выплатить" }).click();
  const dialog = page.locator("dialog[open]");
  await dialog.getByLabel("Сумма").fill("2000");
  await dialog.getByLabel(/^Комментарий/).fill("Аванс");
  await dialog.getByRole("button", { name: "Отправить" }).click();
  await expect(dialog.getByText("Отправлено. Ждём подтверждения.")).toBeVisible();
  await logout(page);

  await login(page, "damir");
  await expect(page.getByText("Точка: Восток-5")).toBeVisible();
  await page.getByRole("button", { name: "Получил(а)" }).click();
  // Табличка сменилась строкой «Получено» со ссылкой в «Мои деньги» нужной точки
  await expect(page.getByText(/^Получено: 2\s000\s*сом$/)).toBeVisible();
  await page.getByRole("link", { name: "Мои деньги" }).first().click();
  await expect(page).toHaveURL(/\/my-pay\?org=/);
  const chips = page.getByRole("navigation", { name: "Точки" });
  await expect(chips.getByRole("link", { name: "Восток-5" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByText("получено", { exact: true })).toBeVisible();
  // В «Центре» этой выплаты нет — у каждой точки свои деньги
  await chips.getByRole("link", { name: "Центр" }).click();
  await expect(chips.getByRole("link", { name: "Центр" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByText("получено", { exact: true })).toHaveCount(0);
  // Смена периода не сбрасывает точку
  await page.getByRole("link", { name: "Прошлый месяц" }).click();
  await expect(chips.getByRole("link", { name: "Центр" })).toHaveAttribute("aria-current", "page");
  await logout(page);

  // Ж2: владельцу — уведомление на его языке
  await login(page, "owner");
  await expect(page).toHaveURL(/\/stats/);
  await page.goto("/notifications");
  await expect(page.getByText(/Дамир подтвердил\(а\) получение 2\s000\s*сом \(Восток-5\)/)).toBeVisible();
});

test("Ж6: «Выберите точку» раз в день, без выбора не закрыть, выбор запоминается", async ({ page }) => {
  await setDamir("Центр", false);
  await login(page, "damir", undefined, { pickOrg: false });
  const pick = page.locator("[data-org-pick]");
  await expect(pick.getByRole("heading", { name: "Выберите точку" })).toBeVisible();
  // Последняя точка — первой и с пометкой
  await expect(pick.getByRole("button").first()).toContainText("Центр");
  await expect(pick.getByRole("button").first()).toContainText("последняя");
  await page.keyboard.press("Escape");
  await expect(pick).toBeVisible();

  await pick.getByRole("button", { name: /Восток-5/ }).click();
  await expect(pick).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Точка" })).toContainText("Восток-5");
  await page.reload();
  await expect(page.getByRole("button", { name: "Точка" })).toContainText("Восток-5");
  await expect(pick).toHaveCount(0);
  const u = await db.user.findUniqueOrThrow({ where: { login: "damir" }, select: { orgPickedOn: true } });
  expect(u.orgPickedOn?.toISOString().slice(0, 10)).toBe(orgPickDay());

  // У кого одна точка — не спрашиваем
  await logout(page);
  await login(page, "erlan", undefined, { pickOrg: false });
  await expect(page).toHaveURL(/\/report\/new/);
  await expect(pick).toHaveCount(0);
});

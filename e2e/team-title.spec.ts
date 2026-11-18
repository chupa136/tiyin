// Должность (TZ 12д Е4) и приглашение с уведомлением (Е3): владелец приглашает Эрлана в «Восток-5»
// как «Мастер маникюра» → у Эрлана колокольчик → «Открыть» → принял → в шапке «Мастер маникюра».
// Нижнее меню владельца: «Зарплата» вместо «Команды» (Е1).
import { expect, test } from "@playwright/test";
import { db, login, logout, orgId, userId } from "./helpers";

test.afterAll(async () => {
  // Вернуть как было: Эрлан только в «Центре»
  const [erlan, east] = await Promise.all([userId("erlan"), orgId("Восток-5")]);
  await db.invitation.deleteMany({ where: { invitedUserId: erlan, organizationId: east } });
  await db.membership.deleteMany({ where: { userId: erlan, organizationId: east } });
  await db.user.update({ where: { id: erlan }, data: { lastOrganizationId: await orgId("Центр") } });
});

test("владелец: «Зарплата» в нижнем меню, «Команда» — в «Ещё»", async ({ page }) => {
  await login(page, "owner");
  await expect(page).toHaveURL(/\/stats/);
  const nav = page.locator("nav").last();
  await expect(nav.getByRole("link", { name: "Зарплата" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Команда" })).toHaveCount(0);
  await nav.getByRole("link", { name: "Ещё" }).click();
  await page.getByRole("link", { name: "Команда" }).click();
  await expect(page.getByRole("heading", { name: "Команда" })).toBeVisible();
});

test("приглашение с должностью → уведомление → принял → в шапке должность", async ({ page }) => {
  await login(page, "owner");
  await expect(page).toHaveURL(/\/stats/);
  await page.goto("/team");
  const invite = page.locator("form").filter({ hasText: "Пригласить по логину" });
  await invite.getByLabel("Логин").fill("erlan");
  await invite.getByRole("button", { name: "Мастер маникюра" }).click();
  await expect(invite.getByLabel(/^Должность/)).toHaveValue("Мастер маникюра");
  await invite.getByRole("button", { name: "Пригласить", exact: true }).click();
  await expect(invite.getByText("Приглашение отправлено")).toBeVisible();
  await expect(page.getByText(/Эрлан.*Мастер маникюра/).first()).toBeVisible();
  // В базе — ключ подсказки, а не текст: на других языках переведётся
  expect((await db.invitation.findFirstOrThrow({ where: { invitedUserId: await userId("erlan"), status: "PENDING" } })).title).toBe("nails");
  await logout(page);

  await login(page, "erlan");
  const bell = page.getByRole("link", { name: /Непрочитанных: 1/ });
  await expect(bell).toBeVisible();
  await bell.click();
  await expect(page.getByText("Приглашение в точку")).toBeVisible();
  await expect(page.getByText(/приглашает вас в «Восток-5» \(Мастер маникюра\)/)).toBeVisible();
  await page.getByRole("link", { name: "Открыть" }).click();
  await expect(page).toHaveURL(/\/invitations/);
  await page.getByRole("button", { name: "Принять" }).click();
  // Текущая точка — новая, в шапке — должность
  await expect(page.locator("header").getByText("Мастер маникюра")).toBeVisible();
});

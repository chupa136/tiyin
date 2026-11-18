"use server";

import { PASSWORD_MIN_LENGTH } from "@/config/app";
import { getT } from "@/i18n/server";
import { destroyOtherSessions, requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/password";

export type PasswordState = { error?: string; ok?: boolean };

export async function changePasswordAction(_prev: PasswordState, formData: FormData): Promise<PasswordState> {
  const t = await getT();
  const user = await requireUser({ allowMustChange: true });
  const current = String(formData.get("current") ?? "");
  const next = String(formData.get("next") ?? "");
  const repeat = String(formData.get("repeat") ?? "");

  if (next.length < PASSWORD_MIN_LENGTH) return { error: t.password.tooShort(PASSWORD_MIN_LENGTH) };
  if (next !== repeat) return { error: t.password.mismatch };

  const row = await db.user.findUniqueOrThrow({ where: { id: user.id }, select: { passwordHash: true } });
  if (user.mustChangePassword) {
    // Обязательная смена сразу после входа по временному паролю: человек только что ввёл его на экране входа,
    // второй раз не спрашиваем (решение пользователя 2026-11-18). Новый не должен совпадать с временным.
    if (await verifyPassword(next, row.passwordHash)) return { error: t.password.sameAsOld };
  } else {
    if (next === current) return { error: t.password.sameAsOld };
    if (!(await verifyPassword(current, row.passwordHash))) return { error: t.password.wrongCurrent };
  }

  await db.user.update({
    where: { id: user.id },
    data: { passwordHash: await hashPassword(next), mustChangePassword: false },
  });
  await destroyOtherSessions(user.id);
  // Без redirect(): переход внутри приложения брал из клиентского кэша старый ответ «/» → «/settings/password»,
  // и человек оставался на той же странице. Форма сама делает полную перезагрузку на «/».
  return { ok: true };
}

"use server";

import bcrypt from "bcryptjs";
import { headers } from "next/headers";
import { LOGIN_IP_MAX, LOGIN_IP_WINDOW_MINUTES, LOGIN_LOCK_MINUTES, LOGIN_MAX_FAILS } from "@/config/app";
import { setLangCookie } from "@/i18n/actions";
import { isLang } from "@/i18n/langs";
import { getT } from "@/i18n/server";
import { createSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { normalizeLogin, verifyPassword } from "@/lib/password";
import { clientIp, createRateLimiter } from "@/lib/rate-limit";

export type LoginState = { error?: string; login?: string; ok?: boolean };

// Для несуществующего логина всё равно считаем bcrypt, чтобы по времени ответа
// нельзя было понять, есть ли такой пользователь.
let dummyHash: string | undefined;

// Перебор с одного IP по многим логинам и «засыпание» входа (TZ 12е Ж5)
const ipLimit = createRateLimiter({ max: LOGIN_IP_MAX, windowMs: LOGIN_IP_WINDOW_MINUTES * 60_000 });

export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const t = await getT();
  const login = normalizeLogin(String(formData.get("login") ?? ""));
  const password = String(formData.get("password") ?? "");
  const fail = (error: string = t.login.invalid) => ({ error, login });

  if (!login || !password) return fail();

  const wait = ipLimit(clientIp(await headers()));
  if (wait > 0) return fail(t.login.locked(Math.ceil(wait / 60_000)));

  const user = await db.user.findUnique({ where: { login } });
  if (!user) {
    dummyHash ??= await bcrypt.hash("dummy-password", 10);
    await verifyPassword(password, dummyHash);
    return fail();
  }

  const now = Date.now();
  if (user.lockedUntil && user.lockedUntil.getTime() > now) {
    return fail(t.login.locked(Math.ceil((user.lockedUntil.getTime() - now) / 60_000)));
  }
  // Блокировка кончилась — счётчик с нуля (сбрасывает только один из параллельных запросов)
  if (user.lockedUntil) {
    await db.user.updateMany({ where: { id: user.id, lockedUntil: user.lockedUntil }, data: { failedLogins: 0, lockedUntil: null } });
  }
  const lockNow = async () => {
    await db.user.updateMany({
      where: { id: user.id, lockedUntil: null },
      data: { lockedUntil: new Date(now + LOGIN_LOCK_MINUTES * 60_000) },
    });
    return fail(t.login.locked(LOGIN_LOCK_MINUTES));
  };

  // Попытка засчитывается атомарно и ДО проверки пароля: пачка параллельных запросов
  // не проверит больше LOGIN_MAX_FAILS паролей (раньше все читали 0 и писали 1).
  const { failedLogins: attempt } = await db.user.update({
    where: { id: user.id },
    data: { failedLogins: { increment: 1 } },
    select: { failedLogins: true },
  });
  if (attempt > LOGIN_MAX_FAILS) return lockNow();

  if (!(await verifyPassword(password, user.passwordHash))) {
    return attempt >= LOGIN_MAX_FAILS ? lockNow() : fail(t.login.invalid);
  }

  // Только после верного пароля — иначе по сообщению можно было бы проверять, есть ли логин
  if (user.blockedAt) return fail(t.login.blocked);

  await db.user.update({ where: { id: user.id }, data: { failedLogins: 0, lockedUntil: null } });
  await createSession(user.id);
  // Язык из аккаунта — на этом телефоне тоже (на любом устройстве после входа тот же язык)
  if (isLang(user.lang)) await setLangCookie(user.lang);
  // Переход делает форма полной перезагрузкой (см. login-form.tsx).
  return { ok: true };
}

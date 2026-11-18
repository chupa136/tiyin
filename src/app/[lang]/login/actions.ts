"use server";

import bcrypt from "bcryptjs";
import { LOGIN_LOCK_MINUTES, LOGIN_MAX_FAILS } from "@/config/app";
import { setLangCookie } from "@/i18n/actions";
import { isLang } from "@/i18n/langs";
import { getT } from "@/i18n/server";
import { createSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { normalizeLogin, verifyPassword } from "@/lib/password";

export type LoginState = { error?: string; login?: string; ok?: boolean };

// Для несуществующего логина всё равно считаем bcrypt, чтобы по времени ответа
// нельзя было понять, есть ли такой пользователь.
let dummyHash: string | undefined;

export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const t = await getT();
  const login = normalizeLogin(String(formData.get("login") ?? ""));
  const password = String(formData.get("password") ?? "");
  const fail = (error: string = t.login.invalid) => ({ error, login });

  if (!login || !password) return fail();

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

  if (!(await verifyPassword(password, user.passwordHash))) {
    const fails = user.failedLogins + 1;
    const lock = fails >= LOGIN_MAX_FAILS;
    await db.user.update({
      where: { id: user.id },
      data: lock
        ? { failedLogins: 0, lockedUntil: new Date(now + LOGIN_LOCK_MINUTES * 60_000) }
        : { failedLogins: fails },
    });
    return fail(lock ? t.login.locked(LOGIN_LOCK_MINUTES) : t.login.invalid);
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

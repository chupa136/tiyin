"use server";

import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { LANG_COOKIE, isLang, type Lang } from "./langs";

const YEAR = 60 * 60 * 24 * 365;

/** Запомнить язык на этом телефоне (cookie — по ней proxy выбирает язык страниц). */
export async function setLangCookie(lang: Lang) {
  (await cookies()).set(LANG_COOKIE, lang, { path: "/", maxAge: YEAR, sameSite: "lax", httpOnly: false });
}

/** Сменить язык: на телефоне и, если человек вошёл, — в аккаунте (на другом телефоне после входа тот же язык). */
export async function setLangAction(lang: string): Promise<{ ok: boolean }> {
  if (!isLang(lang)) return { ok: false };
  await setLangCookie(lang);
  const user = await getCurrentUser();
  if (user) await db.user.update({ where: { id: user.id }, data: { lang } });
  return { ok: true };
}

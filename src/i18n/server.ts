import "server-only";
import { cookies } from "next/headers";
import { lang as rootLang } from "next/root-params";
import { dictionaries, type Dictionary } from "./index";
import { DEFAULT_LANG, LANG_COOKIE, isLang, type Lang } from "./langs";

/**
 * Язык запроса. В серверных компонентах — корневой параметр [lang] (оболочка кэшируется по языку).
 * В Server Actions и Route Handlers корневых параметров нет — там язык из cookie.
 */
export async function getLang(): Promise<Lang> {
  try {
    const l = await rootLang();
    if (isLang(l)) return l;
  } catch {
    // Server Action / Route Handler — ниже читаем cookie
  }
  const c = (await cookies()).get(LANG_COOKIE)?.value;
  return isLang(c) ? c : DEFAULT_LANG;
}

export async function getT(): Promise<Dictionary> {
  return dictionaries[await getLang()];
}

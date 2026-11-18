// Языки приложения (TZ 12б). Без зависимостей — импортируется и в proxy, и на телефоне.
export const LANGS = ["ru", "ky", "en"] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = "ru";
/** Cookie с языком: proxy подставляет его в адрес (/stats → /ky/stats), человек этого не видит. */
export const LANG_COOKIE = "lang";
/** Названия языков — на самих языках, чтобы каждый нашёл свой. */
export const LANG_NAMES: Record<Lang, string> = { ru: "Русский", ky: "Кыргызча", en: "English" };
/** Для Intl (даты, месяцы). */
export const INTL_LOCALE: Record<Lang, string> = { ru: "ru-RU", ky: "ky-KG", en: "en-GB" };

export function isLang(v: unknown): v is Lang {
  return typeof v === "string" && (LANGS as readonly string[]).includes(v);
}

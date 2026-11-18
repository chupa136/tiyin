// Словари всех языков (TZ 12б). Сервер берёт свой через getT() (i18n/server), телефон — через useT() (i18n/client).
import { en } from "./en";
import { ky } from "./ky";
import type { Lang } from "./langs";
import { ru, type Dictionary } from "./ru";

export type { Dictionary } from "./ru";
export type { Lang } from "./langs";

export const dictionaries: Record<Lang, Dictionary> = { ru, ky, en };

/** «Сом (KGS)» для известных, просто код — для остальных. */
export function currencyLabel(t: Dictionary, code: string): string {
  const name = t.currencies[code];
  return name ? `${name} (${code})` : code;
}

/** «Сом» для известных, код — для остальных. */
export function currencyName(t: Dictionary, code: string): string {
  return t.currencies[code] ?? code;
}

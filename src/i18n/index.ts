// Пока один язык. Кыргызский: добавить ky.ts с типом Dictionary и выбор языка здесь.
import { ru } from "./ru";

export type { Dictionary } from "./ru";

export const t = ru;

/** «Сом (KGS)» для известных, просто код — для остальных. */
export function currencyLabel(code: string): string {
  const name = t.currencies[code];
  return name ? `${name} (${code})` : code;
}

/** «Сом» для известных, код — для остальных. */
export function currencyName(code: string): string {
  return t.currencies[code] ?? code;
}

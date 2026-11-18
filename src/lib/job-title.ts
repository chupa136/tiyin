// Должность словами (TZ 12д Е4). Права — по роли (мастер/управляющий), название — отдельно.
// Ключ из подсказок (barber, nails…) переводится на язык человека; своё слово — показывается как написано.
import type { Dictionary } from "@/i18n";
import { dictionaries } from "@/i18n";

export const TITLE_MAX = 40;
export const TITLE_PRESETS = ["barber", "hairdresser", "nails", "brows", "cosmetologist"] as const;

type RoleKey = keyof Dictionary["roles"];

/** Подпись человека: своя должность (или перевод подсказки), иначе роль. */
export function roleLabel(t: Dictionary, role: RoleKey, title?: string | null): string {
  if (!title) return t.roles[role];
  return (t.jobTitles as Record<string, string>)[title] ?? title;
}

/**
 * Из поля формы: пусто → null; «Барбер» / «Barber» / «barber» → ключ подсказки (чтобы переводилось);
 * иначе — как написано (обрезано до TITLE_MAX).
 */
export function normalizeTitle(input: unknown): string | null {
  const s = String(input ?? "").trim().replace(/\s+/g, " ").slice(0, TITLE_MAX);
  if (!s) return null;
  const low = s.toLowerCase();
  for (const key of TITLE_PRESETS) {
    if (key === low) return key;
    for (const d of Object.values(dictionaries)) if (d.jobTitles[key].toLowerCase() === low) return key;
  }
  return s;
}

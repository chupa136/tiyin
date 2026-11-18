"use client";

import { useTransition } from "react";
import { useLang, useT } from "@/i18n/client";
import { setLangAction } from "@/i18n/actions";
import { LANG_NAMES, LANGS } from "@/i18n/langs";
import { clearPageCache } from "@/lib/outbox";

/**
 * «Русский / Кыргызча / English». После выбора — полная перезагрузка:
 * все экраны должны прийти с сервера уже на новом языке.
 */
export function LangSwitcher({ compact = false }: { compact?: boolean }) {
  const t = useT();
  const current = useLang();
  const [pending, start] = useTransition();
  return (
    <div className={`grid grid-cols-3 gap-1 rounded-2xl bg-surface-2 p-1 ${compact ? "text-xs" : "text-sm"}`} role="radiogroup" aria-label={t.settings.language}>
      {LANGS.map((l) => (
        <button
          key={l}
          type="button"
          role="radio"
          lang={l}
          aria-checked={current === l}
          disabled={pending}
          onClick={() => {
            if (l === current) return;
            start(async () => {
              await setLangAction(l);
              // Сохранённые для офлайна экраны — на старом языке; при загрузке сохранятся заново
              await clearPageCache();
              window.location.reload();
            });
          }}
          className={`rounded-xl font-semibold transition ${compact ? "min-h-8 px-2" : "min-h-10 px-2"} ${current === l ? "bg-surface text-accent shadow-card" : "text-muted"}`}
        >
          {LANG_NAMES[l]}
        </button>
      ))}
    </div>
  );
}

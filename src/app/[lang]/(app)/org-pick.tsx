"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import { useT } from "@/i18n/client";
import { switchOrgAction } from "./actions";

const subscribeOnline = (cb: () => void) => {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
};

/**
 * «Выберите точку» — раз в день (с 6:00) у того, кто работает в 2+ точках (TZ 12е Ж6).
 * Закрыть без выбора нельзя; последняя точка — первой и подсвечена.
 * Без сети не показываем (страница могла прийти из кэша, а выбрать всё равно нельзя).
 */
export function OrgPick({ current, options }: { current: string; options: { id: string; name: string; role: string }[] }) {
  const t = useT();
  // На сервере — false: окно появляется только после загрузки, когда понятно, есть ли сеть
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => false);
  const [pending, start] = useTransition();
  const [chosen, setChosen] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!online || done) return null;

  const sorted = [...options].sort((a, b) => Number(b.id === current) - Number(a.id === current));
  const pick = (id: string) => {
    setChosen(id);
    setFailed(false);
    start(async () => {
      try {
        await switchOrgAction(id);
        setDone(true);
      } catch {
        setFailed(true);
      }
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 backdrop-blur-sm sm:items-center">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="org-pick-title"
        data-org-pick
        className="flex w-full max-w-md flex-col gap-3 rounded-3xl bg-surface p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-card"
      >
        <h2 id="org-pick-title" className="text-xl font-bold tracking-tight">
          {t.org.pickTitle}
        </h2>
        <p className="text-sm text-muted">{t.org.pickHint}</p>
        <div className="flex flex-col gap-2">
          {sorted.map((o) => {
            const last = o.id === current;
            return (
              <button
                key={o.id}
                type="button"
                disabled={pending}
                onClick={() => pick(o.id)}
                className={`flex min-h-14 items-center justify-between gap-3 rounded-2xl px-4 text-left transition active:scale-[0.98] disabled:opacity-60 ${
                  last ? "bg-accent text-accent-foreground shadow-card" : "border border-border bg-surface-2"
                }`}
              >
                <span className="min-w-0">
                  <span className="block truncate text-base font-semibold">{o.name}</span>
                  <span className={`block text-xs ${last ? "opacity-80" : "text-muted"}`}>
                    {o.role}
                    {last && ` · ${t.org.pickLast}`}
                  </span>
                </span>
                {pending && chosen === o.id && <span className="text-sm">{t.common.loading}</span>}
              </button>
            );
          })}
        </div>
        {failed && <p className="text-sm text-danger">{t.common.error}</p>}
      </div>
    </div>
  );
}

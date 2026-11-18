"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { useT } from "@/i18n/client";
import { switchOrgAction } from "./actions";

/**
 * Название точки со стрелкой → своё меню со списком точек (как меню аккаунта).
 * Системный <select> не годится: в тёмной теме Windows рисует его варианты белым по белому.
 */
export function OrgSwitcher({
  current,
  options,
}: {
  current: string;
  options: { id: string; name: string }[];
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const ref = useRef<HTMLDivElement>(null);
  const currentName = options.find((o) => o.id === current)?.name ?? "";

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function pick(id: string) {
    setOpen(false);
    if (id !== current) start(() => switchOrgAction(id));
  }

  return (
    <div ref={ref} className="relative min-w-0">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t.org.switchTitle}
        disabled={pending}
        onClick={() => setOpen((v) => !v)}
        className={`flex min-w-0 items-center gap-1 rounded-full py-1 pr-1 transition active:scale-95 ${pending ? "opacity-50" : ""}`}
      >
        <span className="truncate text-lg font-bold tracking-tight">{currentName}</span>
        <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent">
          <Icon name="chevronDown" className={`size-4 transition ${open ? "rotate-180" : ""}`} strokeWidth={2.4} />
        </span>
      </button>

      {open && (
        <div
          role="menu"
          className="absolute left-0 top-[calc(100%+0.5rem)] z-20 w-64 rounded-3xl border border-border bg-surface p-2 shadow-xl"
        >
          <div className="px-3 pb-1 pt-1 text-xs font-medium uppercase tracking-wide text-muted">{t.org.switchTitle}</div>
          {options.map((o) => {
            const active = o.id === current;
            return (
              <button
                key={o.id}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => pick(o.id)}
                className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-2xl px-3 text-left text-base font-medium transition active:scale-[0.98] ${
                  active ? "bg-accent/10 text-accent" : "hover:bg-surface-2"
                }`}
              >
                <span className="truncate">{o.name}</span>
                {active && <Icon name="check" className="size-5 shrink-0" strokeWidth={2.4} />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

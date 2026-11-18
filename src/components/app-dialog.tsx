"use client";

// Окна «Да / Отмена» и «Впишите…» в стиле приложения — вместо системных чёрно-белых
// window.confirm / window.prompt (TZ 12д В1). Вызов из любого обработчика:
//   if (!(await askConfirm({ text: "Удалить?", ok: "Удалить", tone: "danger" }))) return;
//   const value = await askPrompt({ text: "Новый пароль", placeholder: "…" }); // null — отмена
// Само окно одно на всё приложение: <AppDialogHost /> в корневом макете.

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useT } from "@/i18n/client";

type Base = { title?: string; text: string; ok?: string; cancel?: string; tone?: "accent" | "danger" };
type Request =
  | (Base & { id: number; kind: "confirm"; resolve: (v: boolean) => void })
  | (Base & {
      id: number;
      kind: "prompt";
      placeholder?: string;
      hint?: string;
      minLength?: number;
      maxLength?: number;
      resolve: (v: string | null) => void;
    });

let current: Request | null = null;
let seq = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

function open(r: Request) {
  // Уже открыто другое окно — его закрываем как «Отмена»
  if (current) close(current.kind === "confirm" ? false : null);
  current = r;
  emit();
}

function close(value: boolean | string | null) {
  const r = current;
  current = null;
  emit();
  if (!r) return;
  if (r.kind === "confirm") r.resolve(value === true);
  else r.resolve(typeof value === "string" ? value : null);
}

export function askConfirm(opts: Base): Promise<boolean> {
  return new Promise((resolve) => open({ ...opts, id: ++seq, kind: "confirm", resolve }));
}

export function askPrompt(
  opts: Base & { placeholder?: string; hint?: string; minLength?: number; maxLength?: number },
): Promise<string | null> {
  return new Promise((resolve) => open({ ...opts, id: ++seq, kind: "prompt", resolve }));
}

export function AppDialogHost() {
  const req = useSyncExternalStore(subscribe, () => current, () => null);
  if (!req) return null;
  // Новый запрос — новое окно с пустым полем (key), без сброса состояния в эффекте
  return <DialogBody key={req.id} req={req} />;
}

function DialogBody({ req }: { req: Request }) {
  const t = useT();
  const ref = useRef<HTMLDialogElement>(null);
  const [value, setValue] = useState("");

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  const danger = req.tone === "danger";
  const tooShort = req.kind === "prompt" && !!req.minLength && value.trim() !== "" && value.trim().length < req.minLength;
  return (
    <dialog
      ref={ref}
      data-app-dialog=""
      // Esc и нажатие мимо окна — «Отмена»
      onClose={() => current === req && close(req.kind === "confirm" ? false : null)}
      onClick={(e) => e.target === ref.current && ref.current?.close()}
      className="m-auto w-[min(92vw,24rem)] rounded-3xl border border-border bg-surface p-0 text-foreground shadow-2xl backdrop:bg-black/50"
    >
      <form
        method="dialog"
        className="flex flex-col gap-3 p-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (tooShort) return;
          close(req.kind === "confirm" ? true : value.trim());
        }}
      >
        {req.title && <h2 className="text-lg font-semibold">{req.title}</h2>}
        <p className={`whitespace-pre-line ${req.title ? "text-sm text-muted" : "text-base font-medium"}`}>{req.text}</p>
        {req.kind === "prompt" && (
          <label className="flex flex-col gap-1.5">
            <input
              autoFocus
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={req.placeholder}
              maxLength={req.maxLength}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              className="min-h-12 w-full rounded-2xl border border-border bg-surface px-4 text-base outline-none transition focus:border-accent focus:ring-4 focus:ring-accent/15"
            />
            {req.hint && <span className={`text-xs ${tooShort ? "text-danger" : "text-muted"}`}>{req.hint}</span>}
          </label>
        )}
        <div className="mt-1 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => close(req.kind === "confirm" ? false : null)}
            className="min-h-12 rounded-2xl border border-border bg-surface text-base font-semibold transition active:scale-[0.97] hover:bg-surface-2"
          >
            {req.cancel ?? t.common.cancel}
          </button>
          <button
            type="submit"
            disabled={tooShort}
            className={`min-h-12 rounded-2xl text-base font-semibold shadow-card transition active:scale-[0.97] disabled:opacity-50 ${
              danger ? "bg-danger text-white" : "bg-accent text-accent-foreground"
            }`}
          >
            {req.ok ?? t.common.ok}
          </button>
        </div>
      </form>
    </dialog>
  );
}

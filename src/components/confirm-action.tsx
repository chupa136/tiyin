"use client";

import { useState, useTransition } from "react";
import { LazyDialog } from "@/components/lazy-dialog";
import { useT } from "@/i18n/client";

type Result = { error?: string; ok?: boolean };
type Tone = "danger" | "neutral" | "accent";

const toneClass: Record<Tone, string> = {
  danger: "border-danger/30 text-danger hover:bg-danger/5",
  neutral: "border-border text-foreground hover:bg-surface-2",
  accent: "border-accent/30 text-accent hover:bg-accent/5",
};

/**
 * Кнопка действия админки с окном подтверждения.
 * `confirmWord` — что нужно вписать (имя/логин/название), чтобы кнопка стала активной:
 * защита от случайного нажатия. Без него — обычное «Да / Отмена».
 */
export function ConfirmAction({
  label,
  description,
  confirmWord,
  run,
  tone = "danger",
  small = true,
}: {
  label: string;
  description: string;
  confirmWord?: string;
  run: () => Promise<Result>;
  tone?: Tone;
  small?: boolean;
}) {
  const t = useT();
  const [isOpen, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const matches = !confirmWord || typed.trim().toLowerCase() === confirmWord.trim().toLowerCase();

  function open() {
    setTyped("");
    setError(undefined);
    setOpen(true);
  }

  function confirm() {
    start(async () => {
      const r = await run();
      if (r.error) setError(r.error);
      else setOpen(false);
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={open}
        className={`rounded-xl border font-medium transition active:scale-95 ${small ? "px-2.5 py-1 text-xs" : "px-4 py-2 text-sm"} ${toneClass[tone]}`}
      >
        {label}
      </button>
      <LazyDialog open={isOpen} onClose={() => setOpen(false)}>
        <div className="flex flex-col gap-3 p-5">
          <h2 className="text-lg font-semibold">
            {t.admin.confirmTitle}: {label.toLowerCase()}
          </h2>
          <p className="text-sm text-muted">{description}</p>
          {confirmWord && (
            <label className="flex flex-col gap-1.5">
              <span className="text-sm">
                {t.admin.confirmType("")}
                <b className="select-all">{confirmWord}</b>
              </span>
              <input
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                className="min-h-11 rounded-2xl border border-border bg-background px-3 outline-none focus:border-accent"
              />
            </label>
          )}
          {error && <p className="rounded-xl bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}
          <div className="mt-1 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-2xl px-4 py-2 text-sm font-medium hover:bg-surface-2"
            >
              {t.common.cancel}
            </button>
            <button
              type="button"
              disabled={!matches || pending}
              onClick={confirm}
              className={`rounded-2xl px-4 py-2 text-sm font-semibold text-white transition disabled:opacity-40 ${
                tone === "danger" ? "bg-danger" : "bg-accent"
              }`}
            >
              {pending ? t.common.loading : label}
            </button>
          </div>
        </div>
      </LazyDialog>
    </>
  );
}

/** Переименование: окно с полем ввода. */
export function RenameAction({ current, run }: { current: string; run: (name: string) => Promise<Result> }) {
  const t = useT();
  const [isOpen, setOpen] = useState(false);
  const [value, setValue] = useState(current);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setValue(current);
          setError(undefined);
          setOpen(true);
        }}
        className="rounded-xl border border-border px-2.5 py-1 text-xs font-medium transition hover:bg-surface-2 active:scale-95"
      >
        {t.admin.rename}
      </button>
      <LazyDialog open={isOpen} onClose={() => setOpen(false)}>
        <form
          className="flex flex-col gap-3 p-5"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              const r = await run(value);
              if (r.error) setError(r.error);
              else setOpen(false);
            });
          }}
        >
          <h2 className="text-lg font-semibold">{t.admin.rename}</h2>
          <input
            value={value}
            onChange={(e) => setValue(e.target.value)}
            aria-label={t.admin.newName}
            className="min-h-11 rounded-2xl border border-border bg-background px-3 outline-none focus:border-accent"
          />
          {error && <p className="rounded-xl bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className="rounded-2xl px-4 py-2 text-sm font-medium hover:bg-surface-2">
              {t.common.cancel}
            </button>
            <button type="submit" disabled={pending} className="rounded-2xl bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground disabled:opacity-40">
              {pending ? t.common.loading : t.common.save}
            </button>
          </div>
        </form>
      </LazyDialog>
    </>
  );
}

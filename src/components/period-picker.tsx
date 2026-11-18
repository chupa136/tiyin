"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Icon } from "@/components/icons";
import { Button, Input } from "@/components/ui";
import { useT } from "@/i18n/client";
import { addDays, type DayString } from "@/lib/dates";
import { MAX_PERIOD_DAYS, PERIOD_PRESETS, matchPreset, periodQuery, presetPeriod, type Period } from "@/lib/period";

/**
 * Кнопка с текущим периодом; по нажатию — быстрые варианты и свои даты (системный календарь).
 * `today` приходит с сервера: «сегодня» считается по Бишкеку, а не по часам телефона.
 */
export function PeriodPicker({
  label,
  period,
  today,
  path,
  params = {},
}: {
  label: string;
  period: Period;
  today: DayString;
  path: string;
  params?: Record<string, string>;
}) {
  const t = useT();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(period.from);
  const [to, setTo] = useState(period.to);

  const href = (p: Period) => `${path}?${new URLSearchParams({ ...params, ...periodQuery(p) })}`;
  const preset = matchPreset(period, today);
  const yesterday = addDays(today, -1);
  const isDay = (d: DayString) => period.from === d && period.to === d;

  const options = [
    { key: "today", label: t.period.today, p: { from: today, to: today }, active: isDay(today) },
    { key: "yesterday", label: t.period.yesterday, p: { from: yesterday, to: yesterday }, active: isDay(yesterday) },
    ...PERIOD_PRESETS.map((n) => ({
      key: `d${n}`,
      label: t.period.lastDays(n),
      p: presetPeriod(n, today),
      active: preset === n,
    })),
  ];

  function apply(e: FormEvent) {
    e.preventDefault();
    if (!from || !to) return;
    setOpen(false);
    // Порядок и границы поправит сервер (periodFromParams)
    router.push(href({ from, to }));
  }

  const chip = (active: boolean) =>
    `flex min-h-11 items-center justify-center rounded-2xl px-2 text-sm font-semibold transition active:scale-95 ${
      active ? "bg-accent text-accent-foreground" : "bg-surface-2 text-foreground"
    }`;

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <button
        type="button"
        aria-expanded={open}
        aria-label={t.period.choose}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-11 items-center justify-center gap-1 rounded-full px-3 font-semibold transition active:scale-95"
      >
        <span className="truncate">{label}</span>
        <Icon name="chevronDown" className={`size-4 shrink-0 text-accent transition ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="mt-2 flex flex-col gap-3 border-t border-border px-2 pb-2 pt-3">
          <div className="grid grid-cols-3 gap-2">
            {options.map((o) => (
              <Link key={o.key} href={href(o.p)} onClick={() => setOpen(false)} className={chip(o.active)}>
                {o.label}
              </Link>
            ))}
          </div>

          <form onSubmit={apply} className="flex flex-col gap-2">
            <span className="text-sm font-medium text-muted">{t.period.custom}</span>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex min-w-0 flex-col gap-1">
                <span className="text-xs text-muted">{t.period.from}</span>
                <Input
                  type="date"
                  value={from}
                  min={addDays(today, -(MAX_PERIOD_DAYS * 5))}
                  max={today}
                  onChange={(e) => setFrom(e.target.value)}
                  required
                />
              </label>
              <label className="flex min-w-0 flex-col gap-1">
                <span className="text-xs text-muted">{t.period.to}</span>
                <Input type="date" value={to} max={today} onChange={(e) => setTo(e.target.value)} required />
              </label>
            </div>
            <Button type="submit">{t.period.apply}</Button>
          </form>
        </div>
      )}
    </div>
  );
}

"use client";

import { askConfirm } from "@/components/app-dialog";
import { useActionState, useState, useTransition } from "react";
import { LazyDialog } from "@/components/lazy-dialog";
import { Button, ErrorText, Field, Input, SuccessText, Switch } from "@/components/ui";
import { useT } from "@/i18n/client";
import { formatDay } from "@/lib/dates";
import { amountToInput } from "@/lib/money";
import { formatPercent, type PercentBase, type RateValues } from "@/lib/payroll";
import {
  backToDefaultAction,
  saveRateAction,
  setPersonSeesBalanceAction,
  setStaffSeesBalanceAction,
  type RateState,
} from "./actions";

const small =
  "min-h-10 rounded-xl border border-accent/30 px-3 text-sm font-medium text-accent transition active:scale-95 hover:bg-accent/5";

const moneyInput = (minor: number | undefined) => (minor ? amountToInput(minor) : "");

/** Кнопка «Изменить / Задать свою» → окно с формой ставки. */
export type RateStart = { day: string; fromFirstReport: boolean };

export function RateEditor({
  targetUserId,
  start,
  initial,
  defaultBase = "OWN",
  label,
}: {
  targetUserId: string | null;
  /** «Действует с» по умолчанию (TZ 12е Ж3) — defaultRateStart() */
  start: RateStart;
  initial: RateValues | null;
  defaultBase?: PercentBase;
  label: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={small} onClick={() => setOpen(true)}>
        {label}
      </button>
      <LazyDialog open={open} onClose={() => setOpen(false)}>
        <RateForm targetUserId={targetUserId} start={start} initial={initial} defaultBase={defaultBase} onDone={() => setOpen(false)} />
      </LazyDialog>
    </>
  );
}

function RateForm({
  targetUserId,
  start,
  initial,
  defaultBase,
  onDone,
}: {
  targetUserId: string | null;
  start: RateStart;
  initial: RateValues | null;
  defaultBase: PercentBase;
  onDone: () => void;
}) {
  const t = useT();
  const [state, action, pending] = useActionState<RateState, FormData>(saveRateAction.bind(null, targetUserId), {});
  const [base, setBase] = useState<PercentBase>(initial?.percentBase ?? defaultBase);

  return (
    <form action={action} className="flex flex-col gap-3 p-5">
      <h2 className="text-lg font-semibold">{targetUserId ? t.payroll.own : t.payroll.defaultTitle}</h2>
      <Field label={t.payroll.percent}>
        <Input name="percent" inputMode="decimal" defaultValue={initial?.percentBp ? formatPercent(initial.percentBp) : ""} placeholder="0" />
      </Field>
      {/* По умолчанию — «от своих клиентов». «От всей точки» — в самом низу, в «Ещё варианты» (TZ 12д Д3) */}
      <p className="-mt-1 text-xs text-muted">{t.payroll.baseOwnHint}</p>
      <Field label={t.payroll.perClient}>
        <Input name="perClient" inputMode="decimal" defaultValue={moneyInput(initial?.perClient)} placeholder="0" />
      </Field>
      <Field label={t.payroll.perShift}>
        <Input name="perShift" inputMode="decimal" defaultValue={moneyInput(initial?.perShift)} placeholder="0" />
      </Field>
      <Field label={t.payroll.perMonth}>
        <Input name="perMonth" inputMode="decimal" defaultValue={moneyInput(initial?.perMonth)} placeholder="0" />
      </Field>
      <details open={base === "ORG"} className="rounded-2xl bg-surface-2 px-3 py-2">
        <summary className="cursor-pointer text-sm font-medium text-muted">{t.payroll.moreOptions}</summary>
        <div className="mt-2">
          <Switch
            checked={base === "ORG"}
            onChange={(on) => setBase(on ? "ORG" : "OWN")}
            label={t.payroll.baseOrgOption}
            // Общая ставка — предупреждение «все получат одинаково»; у конкретного человека — что это значит для него
            hint={targetUserId ? t.payroll.baseOrgHintPerson : t.payroll.baseOrgHint}
            hintTone={base === "ORG" && !targetUserId ? "warning" : "muted"}
          />
        </div>
      </details>
      <input type="hidden" name="percentBase" value={base} />
      {/* Ставки не было — с первого отчёта (всё внесённое посчитается), была — с сегодня (TZ 12е Ж3) */}
      <Field
        label={t.payroll.effectiveFrom}
        hint={start.fromFirstReport ? t.payroll.effectiveFirstHint(formatDay(start.day, t.lang)) : t.payroll.effectiveHint}
      >
        <Input name="effectiveFrom" type="date" defaultValue={start.day} required />
      </Field>
      <ErrorText>{state.error}</ErrorText>
      {state.ok && <SuccessText>{t.payroll.saved}</SuccessText>}
      <div className="flex gap-2">
        <Button type="button" variant="secondary" className="flex-1" onClick={onDone}>
          {state.ok ? t.common.back : t.common.cancel}
        </Button>
        <Button type="submit" className="flex-1" disabled={pending}>
          {pending ? t.common.loading : t.payroll.save}
        </Button>
      </div>
    </form>
  );
}

export function BackToDefaultButton({ userId, name, today }: { userId: string; name: string; today: string }) {
  const t = useT();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      className={`${small} border-border text-muted`}
      onClick={async () => {
        if (await askConfirm({ text: t.payroll.confirmBackToDefault(name), ok: t.payroll.backToDefault }))
          start(() => void backToDefaultAction(userId, today));
      }}
    >
      {t.payroll.backToDefault}
    </button>
  );
}

/** Двухпозиционный переключатель-«таблетка». */
function Segmented<T extends string>({
  value,
  options,
  onChange,
  disabled,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  disabled?: boolean;
  label: string;
}) {
  return (
    <div
      className="grid gap-1 rounded-2xl bg-surface-2 p-1"
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
      role="radiogroup"
      aria-label={label}
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          disabled={disabled}
          onClick={() => value !== o.value && onChange(o.value)}
          className={`min-h-10 rounded-xl px-2 text-sm font-semibold transition ${value === o.value ? "bg-surface text-accent shadow-card" : "text-muted"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** «Сотрудники видят свои деньги» — сразу всем в точке. */
export function StaffSeesToggle({ on }: { on: boolean }) {
  const t = useT();
  const [pending, start] = useTransition();
  return (
    <Segmented
      label={t.payroll.staffSees}
      value={on ? "on" : "off"}
      disabled={pending}
      options={[
        { value: "on", label: t.payroll.staffSeesOn },
        { value: "off", label: t.payroll.staffSeesOff },
      ]}
      onChange={(v) => start(() => void setStaffSeesBalanceAction(v === "on"))}
    />
  );
}

/** Видит ли этот человек свои деньги: как у всех / показывать / не показывать. */
export function PersonSeesPicker({ userId, own, orgDefault }: { userId: string; own: boolean | null; orgDefault: boolean }) {
  const t = useT();
  const [pending, start] = useTransition();
  const value = own === null ? "default" : own ? "show" : "hide";
  return (
    <Segmented
      label={t.payroll.personSees}
      value={value}
      disabled={pending}
      options={[
        { value: "default", label: t.payroll.personSeesDefault(orgDefault) },
        { value: "show", label: t.payroll.personSeesShow },
        { value: "hide", label: t.payroll.personSeesHide },
      ]}
      onChange={(v) => start(() => void setPersonSeesBalanceAction(userId, v === "default" ? null : v === "show"))}
    />
  );
}

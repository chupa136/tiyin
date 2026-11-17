"use client";

import { useActionState, useState, useTransition } from "react";
import { LazyDialog } from "@/components/lazy-dialog";
import { Button, ErrorText, Field, Input, SuccessText } from "@/components/ui";
import { t } from "@/i18n";
import { amountToInput } from "@/lib/money";
import { formatPercent, type PercentBase, type RateValues } from "@/lib/payroll";
import { backToDefaultAction, saveRateAction, type RateState } from "./actions";

const small =
  "min-h-10 rounded-xl border border-accent/30 px-3 text-sm font-medium text-accent transition active:scale-95 hover:bg-accent/5";

const moneyInput = (minor: number | undefined) => (minor ? amountToInput(minor) : "");

/** Кнопка «Изменить / Задать свою» → окно с формой ставки. */
export function RateEditor({
  targetUserId,
  today,
  initial,
  defaultBase = "OWN",
  label,
}: {
  targetUserId: string | null;
  today: string;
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
        <RateForm targetUserId={targetUserId} today={today} initial={initial} defaultBase={defaultBase} onDone={() => setOpen(false)} />
      </LazyDialog>
    </>
  );
}

function RateForm({
  targetUserId,
  today,
  initial,
  defaultBase,
  onDone,
}: {
  targetUserId: string | null;
  today: string;
  initial: RateValues | null;
  defaultBase: PercentBase;
  onDone: () => void;
}) {
  const [state, action, pending] = useActionState<RateState, FormData>(saveRateAction.bind(null, targetUserId), {});
  const [base, setBase] = useState<PercentBase>(initial?.percentBase ?? defaultBase);

  return (
    <form action={action} className="flex flex-col gap-3 p-5">
      <h2 className="text-lg font-semibold">{targetUserId ? t.payroll.own : t.payroll.defaultTitle}</h2>
      <Field label={t.payroll.percent}>
        <Input name="percent" inputMode="decimal" defaultValue={initial?.percentBp ? formatPercent(initial.percentBp) : ""} placeholder="0" />
      </Field>
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-muted">{t.payroll.percentBase}</span>
        <div className="grid grid-cols-2 gap-1 rounded-2xl bg-surface-2 p-1" role="radiogroup" aria-label={t.payroll.percentBase}>
          {(["OWN", "ORG"] as const).map((b) => (
            <button
              key={b}
              type="button"
              role="radio"
              aria-checked={base === b}
              onClick={() => setBase(b)}
              className={`min-h-10 rounded-xl text-sm font-semibold transition ${base === b ? "bg-surface text-accent shadow-card" : "text-muted"}`}
            >
              {b === "OWN" ? t.payroll.baseOwn : t.payroll.baseOrg}
            </button>
          ))}
        </div>
        <input type="hidden" name="percentBase" value={base} />
      </div>
      <Field label={t.payroll.perClient}>
        <Input name="perClient" inputMode="decimal" defaultValue={moneyInput(initial?.perClient)} placeholder="0" />
      </Field>
      <Field label={t.payroll.perShift}>
        <Input name="perShift" inputMode="decimal" defaultValue={moneyInput(initial?.perShift)} placeholder="0" />
      </Field>
      <Field label={t.payroll.perMonth}>
        <Input name="perMonth" inputMode="decimal" defaultValue={moneyInput(initial?.perMonth)} placeholder="0" />
      </Field>
      <Field label={t.payroll.effectiveFrom} hint={t.payroll.effectiveHint}>
        <Input name="effectiveFrom" type="date" defaultValue={today} required />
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
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      className={`${small} border-border text-muted`}
      onClick={() => {
        if (window.confirm(t.payroll.confirmBackToDefault(name))) start(() => void backToDefaultAction(userId, today));
      }}
    >
      {t.payroll.backToDefault}
    </button>
  );
}

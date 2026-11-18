"use client";

// Окно выплаты: новая (владелец) и правка (владелец — пока нет «Получил(а)», админ — всегда). TZ 12д Г2, Г4.
import { useActionState, useState, useTransition } from "react";
import { deletePayoutAction, editPayoutAction, createPayoutAction, type PayoutState } from "@/app/[lang]/(app)/payroll/actions";
import { adminDeletePayoutAction, adminEditPayoutAction } from "@/app/[lang]/admin/actions";
import { askConfirm } from "@/components/app-dialog";
import { CurrencyPicker } from "@/components/currency-picker";
import { LazyDialog } from "@/components/lazy-dialog";
import { Button, ErrorText, Field, Input, SuccessText } from "@/components/ui";
import { useT } from "@/i18n/client";
import { amountToInput, formatMoney, parseAmount } from "@/lib/money";
import { overLeft } from "@/lib/payroll";

export type EditablePayout = { id: string; amount: number; currency: string; comment: string | null; status: string };
type Mode = "owner" | "admin";

/** «Выплатить» → окно: сумма, валюта, комментарий. left — остаток человека по валютам (для предупреждения). */
export function PayoutButton({
  userId,
  name,
  currencies,
  left,
}: {
  userId: string;
  name: string;
  currencies: string[];
  left: Record<string, number>;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  // Новый ключ при каждом открытии — форма чистая, без прошлого «Отправлено»
  const [key, setKey] = useState(0);
  return (
    <>
      <Button
        type="button"
        onClick={() => {
          setKey((k) => k + 1);
          setOpen(true);
        }}
      >
        {t.payroll.pay}
      </Button>
      <LazyDialog open={open} onClose={() => setOpen(false)}>
        <PayoutForm
          key={key}
          title={t.payroll.payTitle(name)}
          hint={t.payroll.payHint}
          action={createPayoutAction.bind(null, userId)}
          currencies={currencies}
          left={left}
          submitLabel={t.payroll.paySend}
          doneText={t.payroll.paySent}
          onDone={() => setOpen(false)}
        />
      </LazyDialog>
    </>
  );
}

/** «Изменить» и «Удалить» у выплаты в списке. */
export function PayoutRowActions({
  payout,
  mode,
  currencies,
  left,
}: {
  payout: EditablePayout;
  mode: Mode;
  currencies: string[];
  /** Остаток человека по валютам; нет (список админки) — без предупреждения, проверит сервер */
  left?: Record<string, number>;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [key, setKey] = useState(0);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const btn = "min-h-9 rounded-xl border px-3 text-sm font-medium transition active:scale-95 disabled:opacity-50";

  const remove = async () => {
    if (
      !(await askConfirm({
        text: t.payroll.confirmDeletePayout(formatMoney(payout.amount, payout.currency, t.lang)),
        ok: t.payroll.payoutDelete,
        tone: "danger",
      }))
    )
      return;
    start(async () => {
      const r = mode === "admin" ? await adminDeletePayoutAction(payout.id) : await deletePayoutAction(payout.id);
      setError(r.error);
    });
  };

  // Сама эта выплата уже вычтена из остатка (если не «не получал») — при правке она «возвращается»
  const leftWithout =
    left && payout.status !== "REJECTED" ? { ...left, [payout.currency]: (left[payout.currency] ?? 0) + payout.amount } : left;

  return (
    <div className="flex flex-col gap-1">
      <div className="flex gap-2">
        <button
          type="button"
          disabled={pending}
          className={`${btn} border-accent/30 text-accent hover:bg-accent/5`}
          onClick={() => {
            setKey((k) => k + 1);
            setOpen(true);
          }}
        >
          {t.payroll.payoutEdit}
        </button>
        <button type="button" disabled={pending} className={`${btn} border-danger/30 text-danger hover:bg-danger/5`} onClick={() => void remove()}>
          {pending ? t.common.loading : t.payroll.payoutDelete}
        </button>
      </div>
      <ErrorText>{error}</ErrorText>
      <LazyDialog open={open} onClose={() => setOpen(false)}>
        <PayoutForm
          key={key}
          title={t.payroll.payoutEditTitle}
          action={(mode === "admin" ? adminEditPayoutAction : editPayoutAction).bind(null, payout.id)}
          initial={payout}
          currencies={currencies}
          left={leftWithout}
          submitLabel={t.payroll.payoutSave}
          doneText={t.payroll.payoutSaved}
          onDone={() => setOpen(false)}
        />
      </LazyDialog>
    </div>
  );
}

function PayoutForm({
  title,
  hint,
  action,
  initial,
  currencies,
  left,
  submitLabel,
  doneText,
  onDone,
}: {
  title: string;
  hint?: string;
  action: (prev: PayoutState, fd: FormData) => Promise<PayoutState>;
  initial?: EditablePayout;
  currencies: string[];
  left?: Record<string, number>;
  submitLabel: string;
  doneText: string;
  onDone: () => void;
}) {
  const t = useT();
  const [state, formAction, pending] = useActionState<PayoutState, FormData>(action, {});
  const [currency, setCurrency] = useState(initial?.currency ?? "KGS");
  const [amount, setAmount] = useState(initial ? amountToInput(initial.amount) : "");
  const [comment, setComment] = useState(initial?.comment ?? "");

  // Больше остатка — предупреждение сразу, комментарий обязателен (то же проверяет сервер)
  const minor = parseAmount(amount);
  // Уменьшили сумму при правке — остаток только лучше, предупреждать не о чем (то же на сервере)
  const reduced = !!initial && initial.currency === currency && !!minor && minor <= initial.amount;
  const over = left && minor && !reduced ? overLeft(left[currency] ?? 0, minor) : 0;

  return (
    <form action={formAction} className="flex flex-col gap-3 p-5">
      <h2 className="text-lg font-semibold">{title}</h2>
      {hint && <p className="text-sm text-muted">{hint}</p>}
      <Field label={t.payroll.payAmount}>
        <Input
          name="amount"
          inputMode="decimal"
          placeholder="0"
          required
          disabled={state.ok}
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
      </Field>
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-muted">{t.report.currency}</span>
        <CurrencyPicker name="currency" value={currency} onChange={setCurrency} extra={currencies} />
      </div>
      {over > 0 && !state.ok && (
        <p role="alert" className="rounded-xl bg-warning/10 px-3 py-2 text-sm text-warning">
          {t.payroll.overLeft(formatMoney(over, currency, t.lang))}
        </p>
      )}
      <Field label={over > 0 ? t.payroll.payCommentRequired : t.payroll.payComment}>
        <Input
          name="comment"
          maxLength={500}
          disabled={state.ok}
          required={over > 0}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
        />
      </Field>
      <ErrorText>{state.error}</ErrorText>
      {state.ok && <SuccessText>{doneText}</SuccessText>}
      <div className="flex gap-2">
        <Button type="button" variant="secondary" className="flex-1" onClick={onDone}>
          {state.ok ? t.common.back : t.common.cancel}
        </Button>
        {!state.ok && (
          <Button type="submit" className="flex-1" disabled={pending}>
            {pending ? t.common.loading : submitLabel}
          </Button>
        )}
      </div>
    </form>
  );
}

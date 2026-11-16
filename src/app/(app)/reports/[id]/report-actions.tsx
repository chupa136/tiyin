"use client";

import { useActionState, useState, useTransition } from "react";
import { Button, ErrorText, Field, Input, Select, SuccessText } from "@/components/ui";
import { COMMENT_MAX_LENGTH, CURRENCIES, type CurrencyCode } from "@/config/app";
import { t } from "@/i18n";
import {
  deleteReportAction,
  dismissDuplicateAction,
  restoreReportAction,
  updateReportAction,
  type EditState,
} from "./actions";

export function EditReportForm({
  id,
  amount,
  currency,
  paymentType,
  comment,
  paymentTypes,
}: {
  id: string;
  amount: string;
  currency: CurrencyCode;
  paymentType: string;
  comment: string;
  paymentTypes: string[];
}) {
  const [state, action, pending] = useActionState<EditState, FormData>(updateReportAction.bind(null, id), {});

  return (
    <form action={action} className="flex flex-col gap-3">
      <Field label={t.report.amount}>
        <Input name="amount" defaultValue={amount} inputMode="decimal" className="tabular text-lg" required />
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label={t.report.currency}>
          <Select name="currency" defaultValue={currency}>
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {t.currencies[c]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t.report.paymentType}>
          <Select name="paymentType" defaultValue={paymentType}>
            {paymentTypes.map((p) => (
              <option key={p} value={p}>
                {t.paymentTypes[p] ?? p}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label={t.report.comment}>
        <Input name="comment" defaultValue={comment} maxLength={COMMENT_MAX_LENGTH} />
      </Field>
      <ErrorText>{state.error}</ErrorText>
      {state.ok && <SuccessText>{t.report.saved}</SuccessText>}
      <Button type="submit" disabled={pending}>
        {pending ? t.common.loading : t.common.save}
      </Button>
    </form>
  );
}

/** Кнопка серверного действия с подтверждением и показом ошибки. */
function ActionButton({
  label,
  confirm,
  variant,
  run,
}: {
  label: string;
  confirm?: string;
  variant: "danger" | "secondary";
  run: () => Promise<EditState>;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();

  return (
    <div className="flex flex-col gap-2">
      <Button
        variant={variant}
        disabled={pending}
        onClick={() => {
          if (confirm && !window.confirm(confirm)) return;
          start(async () => setError((await run()).error));
        }}
      >
        {pending ? t.common.loading : label}
      </Button>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

export function DeleteButton({ id }: { id: string }) {
  return (
    <ActionButton
      label={t.common.delete}
      confirm={t.report.confirmDelete}
      variant="danger"
      run={() => deleteReportAction(id)}
    />
  );
}

export function RestoreButton({ id }: { id: string }) {
  return <ActionButton label={t.common.restore} variant="secondary" run={() => restoreReportAction(id)} />;
}

export function DismissDuplicateButton({ id }: { id: string }) {
  return <ActionButton label={t.report.notDuplicate} variant="secondary" run={() => dismissDuplicateAction(id)} />;
}

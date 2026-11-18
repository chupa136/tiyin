"use client";

import { askConfirm } from "@/components/app-dialog";
import { useRouter } from "next/navigation";
import { useActionState, useState, useTransition } from "react";
import { PhotoPicker } from "@/components/photo-picker";
import { Dropdown } from "@/components/dropdown";
import { Button, ErrorText, Field, Input, SuccessText } from "@/components/ui";
import { CurrencyPicker } from "@/components/currency-picker";
import { COMMENT_MAX_LENGTH, type CurrencyCode } from "@/config/app";
import { useT } from "@/i18n/client";
import { uploadPhoto } from "@/lib/image";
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
  usedCurrencies,
}: {
  id: string;
  amount: string;
  currency: CurrencyCode;
  paymentType: string;
  comment: string;
  paymentTypes: string[];
  usedCurrencies: string[];
}) {
  const t = useT();
  const [state, action, pending] = useActionState<EditState, FormData>(updateReportAction.bind(null, id), {});
  const [currencyValue, setCurrencyValue] = useState<CurrencyCode>(currency);

  return (
    <form action={action} className="flex flex-col gap-3">
      <Field label={t.report.amount}>
        <Input name="amount" defaultValue={amount} inputMode="decimal" className="tabular text-lg" required />
      </Field>
      <Field label={t.report.currency}>
        <CurrencyPicker name="currency" value={currencyValue} onChange={setCurrencyValue} extra={usedCurrencies} />
      </Field>
      <div>
        <Field label={t.report.paymentType}>
          <Dropdown
            name="paymentType"
            ariaLabel={t.report.paymentType}
            defaultValue={paymentType}
            options={paymentTypes.map((p) => ({ value: p, label: t.paymentTypes[p] ?? p }))}
          />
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

/** Добавить или заменить фото у существующего отчёта. */
export function PhotoUpload({ id, hasPhoto }: { id: string; hasPhoto: boolean }) {
  const t = useT();
  const router = useRouter();
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string }>();

  async function send() {
    if (!photo) return;
    setPending(true);
    const ok = await uploadPhoto(id, photo);
    setPending(false);
    setMessage({ ok, text: ok ? t.photo.uploaded : t.common.error });
    if (ok) {
      setPhoto(null);
      router.refresh();
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <PhotoPicker value={photo} onChange={setPhoto} label={hasPhoto ? t.photo.replace : t.photo.add} />
      {photo && (
        <Button onClick={send} disabled={pending}>
          {pending ? t.photo.uploading : t.common.save}
        </Button>
      )}
      {message && (message.ok ? <SuccessText>{message.text}</SuccessText> : <ErrorText>{message.text}</ErrorText>)}
    </div>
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
  const t = useT();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();

  return (
    <div className="flex flex-col gap-2">
      <Button
        variant={variant}
        disabled={pending}
        onClick={async () => {
          if (confirm && !(await askConfirm({ text: confirm, ok: label, tone: variant === "danger" ? "danger" : "accent" }))) return;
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
  const t = useT();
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
  const t = useT();
  return <ActionButton label={t.common.restore} variant="secondary" run={() => restoreReportAction(id)} />;
}

export function DismissDuplicateButton({ id }: { id: string }) {
  const t = useT();
  return <ActionButton label={t.report.notDuplicate} variant="secondary" run={() => dismissDuplicateAction(id)} />;
}

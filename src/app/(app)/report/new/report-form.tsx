"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { PhotoPicker } from "@/components/photo-picker";
import { Button, ErrorText, Field, Input, Select, SuccessText } from "@/components/ui";
import { CurrencyPicker } from "@/components/currency-picker";
import { COMMENT_MAX_LENGTH, CURRENCY_RE, DEFAULT_CURRENCY, type CurrencyCode } from "@/config/app";
import { t } from "@/i18n";
import { enqueue, flushOutbox } from "@/lib/outbox";
import { uuid } from "@/lib/uuid";
import { formatMoney, parseAmount } from "@/lib/money";

export type ReportFormProps = {
  userId: string;
  userName: string;
  organizationId: string;
  orgName: string;
  showOrgName: boolean;
  paymentTypes: string[];
  masters: { id: string; name: string }[];
  /** Порог «крупной суммы» по валютам; для остальных валют подтверждения нет. */
  largeAmount: Partial<Record<CurrencyCode, number>>;
  /** Валюты, уже встречавшиеся в точке. */
  usedCurrencies: string[];
};

/** Кнопки-переключатели: крупные, чтобы попадать пальцем. */
function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="grid auto-cols-fr grid-flow-col gap-1 rounded-2xl bg-surface-2 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`min-h-11 select-none rounded-xl text-base font-semibold transition active:scale-[0.97] ${
            value === o.value ? "bg-surface text-accent shadow-card" : "text-muted"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function ReportForm({
  userId,
  userName,
  organizationId,
  orgName,
  showOrgName,
  paymentTypes,
  masters,
  largeAmount,
  usedCurrencies,
}: ReportFormProps) {
  const router = useRouter();
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState<CurrencyCode>(DEFAULT_CURRENCY);
  const [paymentType, setPaymentType] = useState(paymentTypes[0] ?? "QR");
  const [comment, setComment] = useState("");
  const [masterId, setMasterId] = useState("");
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const [success, setSuccess] = useState<string>();
  const [warning, setWarning] = useState<string>();

  // Любая неожиданная ошибка — сообщение, а не молчащая кнопка (так было с crypto.randomUUID по http).
  function onSubmit(e: FormEvent) {
    e.preventDefault();
    submit().catch(() => {
      setPending(false);
      setError(t.common.error);
    });
  }

  async function submit() {
    setError(undefined);
    setSuccess(undefined);
    setWarning(undefined);

    const minor = parseAmount(amount);
    if (minor === null) return setError(t.report.invalidAmount);
    if (!CURRENCY_RE.test(currency)) return setError(t.currency.invalid);
    const large = largeAmount[currency];
    if (large !== undefined && minor > large && !window.confirm(t.report.confirmLarge(formatMoney(minor, currency)))) return;
    if (paymentType === "QR" && !photo && !window.confirm(t.photo.noPhotoConfirm)) return;

    // Отчёт всегда идёт через очередь на телефоне (TZ 8): сначала сохраняем, потом отправляем.
    const id = uuid();
    setPending(true);
    try {
      await enqueue({
        id,
        userId,
        orgName,
        masterName: masters.find((m) => m.id === masterId)?.name ?? userName,
        photo,
        payload: {
          id,
          organizationId,
          masterId: masterId || undefined,
          amount: minor,
          currency,
          paymentType,
          comment: comment.trim() || null,
          deviceCreatedAt: new Date().toISOString(),
        },
      });
    } catch {
      // IndexedDB недоступна (например, приватный режим) — без очереди не сохраняем
      setPending(false);
      return setError(t.common.error);
    }

    // Отчёт сохранён на телефоне — форму очищаем сразу (фото тоже, иначе уйдёт со следующим).
    setAmount("");
    setComment("");
    setPhoto(null);
    const money = formatMoney(minor, currency);

    const result = (await flushOutbox(userId)).get(id) ?? "pending";
    setPending(false);
    if (result === "sent") {
      setSuccess(`${t.report.saved}: ${money}`);
      router.refresh();
    } else if (result === "rejected") {
      setError(t.common.error);
    } else if (result === "unauthorized") {
      router.push("/login");
    } else {
      setWarning(`${t.outbox.savedOffline}: ${money}`);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      {showOrgName && (
        <div className="rounded-xl bg-accent/10 px-3 py-2 text-center text-lg font-bold text-accent">{orgName}</div>
      )}

      {masters.length > 0 && (
        <Field label={t.report.master}>
          <Select value={masterId} onChange={(e) => setMasterId(e.target.value)}>
            <option value="">{t.report.forMyself}</option>
            {masters.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </Select>
        </Field>
      )}

      <Field label={t.report.amount}>
        <Input
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          inputMode="decimal"
          autoComplete="off"
          placeholder={t.report.amountPlaceholder}
          className="tabular min-h-16 text-center text-3xl font-semibold"
          aria-invalid={!!error}
        />
      </Field>

      <Field label={t.report.currency}>
        <CurrencyPicker value={currency} onChange={setCurrency} extra={usedCurrencies} />
      </Field>

      <Segmented
        label={t.report.paymentType}
        value={paymentType}
        onChange={setPaymentType}
        options={paymentTypes.map((p) => ({ value: p, label: t.paymentTypes[p] ?? p }))}
      />

      <Field label={t.report.comment}>
        <Input
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          maxLength={COMMENT_MAX_LENGTH}
          placeholder={t.report.commentPlaceholder}
        />
      </Field>

      <PhotoPicker value={photo} onChange={setPhoto} highlight={paymentType === "QR"} />

      <ErrorText>{error}</ErrorText>
      <SuccessText>{success}</SuccessText>
      {warning && (
        <p role="status" className="rounded-xl bg-warning/10 px-3 py-2 text-sm text-warning">
          ⏳ {warning}
        </p>
      )}

      <Button type="submit" disabled={!!pending} className="min-h-14 text-lg">
        {pending ? t.common.loading : t.report.submit}
      </Button>
    </form>
  );
}

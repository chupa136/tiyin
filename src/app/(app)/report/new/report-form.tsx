"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { PhotoPicker } from "@/components/photo-picker";
import { Button, ErrorText, Field, Input, Select, SuccessText } from "@/components/ui";
import { CurrencyPicker } from "@/components/currency-picker";
import { COMMENT_MAX_LENGTH, CURRENCY_RE, DEFAULT_CURRENCY, type CurrencyCode } from "@/config/app";
import { t } from "@/i18n";
import { uploadPhoto } from "@/lib/image";
import { formatMoney, parseAmount } from "@/lib/money";

export type ReportFormProps = {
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
  const [pending, setPending] = useState<false | "report" | "photo">(false);
  const [error, setError] = useState<string>();
  const [success, setSuccess] = useState<string>();
  const [photoFailedId, setPhotoFailedId] = useState<string>();

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(undefined);
    setSuccess(undefined);
    setPhotoFailedId(undefined);

    const minor = parseAmount(amount);
    if (minor === null) return setError(t.report.invalidAmount);
    if (!CURRENCY_RE.test(currency)) return setError(t.currency.invalid);
    const large = largeAmount[currency];
    if (large !== undefined && minor > large && !window.confirm(t.report.confirmLarge(formatMoney(minor, currency)))) return;
    if (paymentType === "QR" && !photo && !window.confirm(t.photo.noPhotoConfirm)) return;

    const id = crypto.randomUUID();
    setPending("report");
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          id,
          organizationId,
          masterId: masterId || undefined,
          amount: minor,
          currency,
          paymentType,
          comment: comment.trim() || null,
          deviceCreatedAt: new Date().toISOString(),
        }),
      });
      if (res.status === 401) return router.push("/login");
      if (!res.ok) return setError(res.status === 403 ? t.common.forbidden : t.common.error);

      const data: { duplicateOfId: string | null } = await res.json();
      // Отчёт уже на сервере — форму очищаем сразу; фото отправляем вторым запросом.
      setAmount("");
      setComment("");
      if (photo) {
        setPending("photo");
        // Фото очищаем в любом случае, иначе оно уйдёт со следующим отчётом.
        if (!(await uploadPhoto(id, photo))) setPhotoFailedId(id);
        setPhoto(null);
      }
      setSuccess(
        `${t.report.saved}: ${formatMoney(minor, currency)}${data.duplicateOfId ? ` (${t.report.duplicate})` : ""}`,
      );
      router.refresh();
    } catch {
      setError(t.common.networkError);
    } finally {
      setPending(false);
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
      {photoFailedId && (
        <p role="alert" className="rounded-xl bg-warning/10 px-3 py-2 text-sm text-warning">
          {t.photo.uploadFailed}{" "}
          <Link href={`/reports/${photoFailedId}`} className="font-medium underline">
            {t.photo.openReport}
          </Link>
        </p>
      )}

      <Button type="submit" disabled={!!pending} className="min-h-14 text-lg">
        {pending === "photo" ? t.photo.uploading : pending ? t.common.loading : t.report.submit}
      </Button>
    </form>
  );
}

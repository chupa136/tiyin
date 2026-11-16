"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button, ErrorText, Field, Input, Select, SuccessText } from "@/components/ui";
import { COMMENT_MAX_LENGTH, CURRENCIES, type CurrencyCode } from "@/config/app";
import { t } from "@/i18n";
import { formatMoney, parseAmount } from "@/lib/money";

export type ReportFormProps = {
  organizationId: string;
  orgName: string;
  showOrgName: boolean;
  paymentTypes: string[];
  masters: { id: string; name: string }[];
  largeAmount: Record<CurrencyCode, number>;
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
    <div role="radiogroup" aria-label={label} className="grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-background p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`min-h-11 rounded-lg text-base font-medium transition ${
            value === o.value ? "bg-surface text-accent shadow-sm" : "text-muted"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function ReportForm({ organizationId, orgName, showOrgName, paymentTypes, masters, largeAmount }: ReportFormProps) {
  const router = useRouter();
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState<CurrencyCode>("KGS");
  const [paymentType, setPaymentType] = useState(paymentTypes[0] ?? "QR");
  const [comment, setComment] = useState("");
  const [masterId, setMasterId] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const [success, setSuccess] = useState<string>();

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(undefined);
    setSuccess(undefined);

    const minor = parseAmount(amount);
    if (minor === null) return setError(t.report.invalidAmount);
    if (minor > largeAmount[currency] && !window.confirm(t.report.confirmLarge(formatMoney(minor, currency)))) return;

    setPending(true);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          id: crypto.randomUUID(),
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
      setSuccess(
        `${t.report.saved}: ${formatMoney(minor, currency)}${data.duplicateOfId ? ` (${t.report.duplicate})` : ""}`,
      );
      setAmount("");
      setComment("");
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

      <Segmented
        label={t.report.currency}
        value={currency}
        onChange={setCurrency}
        options={CURRENCIES.map((c) => ({ value: c, label: t.currencies[c] }))}
      />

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

      <ErrorText>{error}</ErrorText>
      <SuccessText>{success}</SuccessText>

      <Button type="submit" disabled={pending} className="min-h-14 text-lg">
        {pending ? t.common.loading : t.report.submit}
      </Button>
    </form>
  );
}

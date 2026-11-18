"use client";

import { useActionState } from "react";
import { Button, Card, ErrorText, Input, SuccessText } from "@/components/ui";
import { useT } from "@/i18n/client";
import { amountToInput, formatMoney } from "@/lib/money";
import { saveCashCountAction, type CashState } from "./actions";

type Row = { currency: string; expected: number; counted: number | null; countedBy: string | null };

export function CashCheck({ day, rows }: { day: string; rows: Row[] }) {
  const t = useT();
  const [state, action, pending] = useActionState<CashState, FormData>(saveCashCountAction.bind(null, day), {});
  return (
    <Card className="flex flex-col gap-3">
      <div>
        <h2 className="font-semibold">{t.cash.title}</h2>
        <p className="text-sm text-muted">{t.cash.hint}</p>
      </div>
      <form action={action} className="flex flex-col gap-3">
        {rows.map((r) => {
          const diff = r.counted === null ? null : r.counted - r.expected;
          return (
            <div key={r.currency} className="flex flex-col gap-1">
              <div className="flex items-baseline justify-between text-sm">
                <span className="text-muted">{t.cash.expected}</span>
                <span className="tabular font-medium">{formatMoney(r.expected, r.currency, t.lang)}</span>
              </div>
              <Input
                // key: после сохранения поле показывает сохранённое значение
                key={`${r.currency}-${r.counted}`}
                name={`c_${r.currency}`}
                defaultValue={r.counted === null ? "" : amountToInput(r.counted)}
                inputMode="decimal"
                autoComplete="off"
                placeholder={`${t.cash.counted}, ${r.currency}`}
                aria-label={`${t.cash.counted} ${r.currency}`}
                className="tabular text-lg"
              />
              {diff !== null && (
                <p className={`text-sm font-medium ${diff === 0 ? "text-accent" : "text-warning"}`}>
                  {t.cash.diff}:{" "}
                  {diff === 0 ? t.cash.match : diff < 0 ? t.cash.short(formatMoney(-diff, r.currency, t.lang)) : t.cash.over(formatMoney(diff, r.currency, t.lang))}
                  {r.countedBy && <span className="font-normal text-muted"> · {t.cash.by(r.countedBy)}</span>}
                </p>
              )}
            </div>
          );
        })}
        <ErrorText>{state.error}</ErrorText>
        {state.ok && <SuccessText>{t.cash.saved}</SuccessText>}
        <Button type="submit" variant="secondary" disabled={pending}>
          {pending ? t.common.loading : t.cash.save}
        </Button>
      </form>
    </Card>
  );
}

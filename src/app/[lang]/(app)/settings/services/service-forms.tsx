"use client";

import { askConfirm } from "@/components/app-dialog";
import { useActionState, useState, useTransition } from "react";
import { CurrencyPicker } from "@/components/currency-picker";
import { Button, ErrorText, Field, Input } from "@/components/ui";
import { DEFAULT_CURRENCY } from "@/config/app";
import { useT } from "@/i18n/client";
import { addServiceAction, removeServiceAction, type ServiceState } from "./actions";

export function AddServiceForm() {
  const t = useT();
  const [currency, setCurrency] = useState(DEFAULT_CURRENCY);
  const [state, action, pending] = useActionState<ServiceState, FormData>(addServiceAction, {});
  return (
    <form action={action} className="flex flex-col gap-3">
      <Field label={t.services.name}>
        <Input name="name" maxLength={40} placeholder={t.services.namePlaceholder} required autoComplete="off" />
      </Field>
      <Field label={t.services.amount}>
        <Input name="amount" inputMode="decimal" placeholder="500" required autoComplete="off" />
      </Field>
      <CurrencyPicker value={currency} onChange={setCurrency} name="currency" />
      <ErrorText>{state.error}</ErrorText>
      <Button type="submit" disabled={pending}>
        {pending ? t.common.loading : t.services.add}
      </Button>
    </form>
  );
}

export function RemoveServiceButton({ id, name }: { id: string; name: string }) {
  const t = useT();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={async () => {
        if (await askConfirm({ text: t.services.confirmRemove(name), ok: t.services.remove, tone: "danger" }))
          start(() => void removeServiceAction(id));
      }}
      className="min-h-11 shrink-0 rounded-xl px-3 text-sm font-medium text-danger transition active:scale-95 disabled:opacity-50"
    >
      {t.services.remove}
    </button>
  );
}

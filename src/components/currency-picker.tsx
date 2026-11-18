"use client";

import { useState } from "react";
import { Dropdown } from "@/components/dropdown";
import { Input } from "@/components/ui";
import { COMMON_CURRENCIES } from "@/config/app";
import { currencyLabel } from "@/i18n";
import { useT } from "@/i18n/client";

const OTHER = "__other";

/**
 * Валюта: список по нажатию (сом по умолчанию) + «Другая…» с вводом кода из 3 букв.
 * `extra` — валюты, которые уже встречались в точке (чтобы не вводить код заново).
 * `name` — для обычных форм: значение уходит скрытым полем.
 */
export function CurrencyPicker({
  value,
  onChange,
  extra = [],
  name,
}: {
  value: string;
  onChange: (code: string) => void;
  extra?: string[];
  name?: string;
}) {
  const t = useT();
  const options = [...new Set([...COMMON_CURRENCIES, ...extra])];
  const [custom, setCustom] = useState(!options.includes(value));

  return (
    <div className="flex flex-col gap-2">
      <Dropdown
        ariaLabel={t.report.currency}
        value={custom ? OTHER : value}
        onChange={(v) => {
          if (v === OTHER) {
            setCustom(true);
            onChange("");
          } else {
            setCustom(false);
            onChange(v);
          }
        }}
        options={[...options.map((c) => ({ value: c, label: currencyLabel(t, c) })), { value: OTHER, label: t.currency.other }]}
      />
      {custom && (
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 3))}
          placeholder={t.currency.codePlaceholder}
          aria-label={t.currency.codeHint}
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          autoFocus
          className="uppercase tracking-widest"
        />
      )}
      {name && <input type="hidden" name={name} value={value} />}
    </div>
  );
}

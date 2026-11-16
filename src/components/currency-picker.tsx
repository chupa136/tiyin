"use client";

import { useState } from "react";
import { Input, Select } from "@/components/ui";
import { COMMON_CURRENCIES } from "@/config/app";
import { currencyLabel, t } from "@/i18n";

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
  const options = [...new Set([...COMMON_CURRENCIES, ...extra])];
  const [custom, setCustom] = useState(!options.includes(value));

  return (
    <div className="flex flex-col gap-2">
      <Select
        aria-label={t.report.currency}
        value={custom ? OTHER : value}
        onChange={(e) => {
          if (e.target.value === OTHER) {
            setCustom(true);
            onChange("");
          } else {
            setCustom(false);
            onChange(e.target.value);
          }
        }}
        className="text-lg font-medium"
      >
        {options.map((c) => (
          <option key={c} value={c}>
            {currencyLabel(c)}
          </option>
        ))}
        <option value={OTHER}>{t.currency.other}</option>
      </Select>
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

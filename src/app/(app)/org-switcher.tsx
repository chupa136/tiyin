"use client";

import { useTransition } from "react";
import { Icon } from "@/components/icons";
import { t } from "@/i18n";
import { switchOrgAction } from "./actions";

/**
 * Название точки со стрелкой; поверх — невидимый <select>, поэтому по нажатию
 * открывается системный выбор телефона (удобнее любого самодельного списка).
 */
export function OrgSwitcher({
  current,
  options,
}: {
  current: string;
  options: { id: string; name: string }[];
}) {
  const [pending, start] = useTransition();
  const currentName = options.find((o) => o.id === current)?.name ?? "";

  return (
    <label
      className={`relative flex min-w-0 items-center gap-1 rounded-full py-1 pl-0 pr-1 transition active:scale-95 ${pending ? "opacity-50" : ""}`}
    >
      <span className="truncate text-lg font-bold tracking-tight">{currentName}</span>
      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent">
        <Icon name="chevronDown" className="size-4" strokeWidth={2.4} />
      </span>
      <select
        aria-label={t.org.switchTitle}
        value={current}
        disabled={pending}
        onChange={(e) => start(() => switchOrgAction(e.target.value))}
        className="absolute inset-0 cursor-pointer opacity-0"
      >
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </select>
    </label>
  );
}

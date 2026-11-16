"use client";

import { useTransition } from "react";
import { t } from "@/i18n";
import { switchOrgAction } from "./actions";

export function OrgSwitcher({
  current,
  options,
}: {
  current: string;
  options: { id: string; name: string }[];
}) {
  const [pending, start] = useTransition();

  return (
    <select
      aria-label={t.org.switchTitle}
      value={current}
      disabled={pending}
      onChange={(e) => start(() => switchOrgAction(e.target.value))}
      className="max-w-[55vw] truncate rounded-lg bg-transparent py-1 pr-1 text-lg font-bold tracking-tight outline-none"
    >
      {options.map((o) => (
        <option key={o.id} value={o.id}>
          {o.name}
        </option>
      ))}
    </select>
  );
}

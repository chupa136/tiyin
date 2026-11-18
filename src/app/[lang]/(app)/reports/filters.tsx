"use client";

import { useRouter } from "next/navigation";
import { Dropdown } from "@/components/dropdown";
import { useT } from "@/i18n/client";

export function ReportFilters({
  params,
  masters,
  paymentTypes,
}: {
  /** Период (day или from/to) + фильтры master/type. */
  params: Record<string, string> & { master: string; type: string };
  masters: { id: string; name: string }[];
  paymentTypes: string[];
}) {
  const t = useT();
  const router = useRouter();
  const go = (patch: { master?: string; type?: string }) => {
    const next = { ...params, ...patch };
    const qs = new URLSearchParams(Object.entries(next).filter(([, v]) => v));
    router.replace(`/reports?${qs}`);
  };

  return (
    <div className="grid grid-cols-2 gap-2">
      <Dropdown
        ariaLabel={t.report.filterMaster}
        value={params.master}
        onChange={(v) => go({ master: v })}
        options={[{ value: "", label: `${t.report.filterMaster}: ${t.common.all}` }, ...masters.map((m) => ({ value: m.id, label: m.name }))]}
      />
      <Dropdown
        ariaLabel={t.report.filterType}
        value={params.type}
        onChange={(v) => go({ type: v })}
        options={[
          { value: "", label: `${t.report.filterType}: ${t.common.all}` },
          ...paymentTypes.map((p) => ({ value: p, label: t.paymentTypes[p] ?? p })),
        ]}
      />
    </div>
  );
}

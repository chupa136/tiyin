"use client";

import { useRouter } from "next/navigation";
import { Select } from "@/components/ui";
import { t } from "@/i18n";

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
  const router = useRouter();
  const go = (patch: { master?: string; type?: string }) => {
    const next = { ...params, ...patch };
    const qs = new URLSearchParams(Object.entries(next).filter(([, v]) => v));
    router.replace(`/reports?${qs}`);
  };

  return (
    <div className="grid grid-cols-2 gap-2">
      <Select aria-label={t.report.filterMaster} value={params.master} onChange={(e) => go({ master: e.target.value })}>
        <option value="">{t.report.filterMaster}: {t.common.all}</option>
        {masters.map((m) => (
          <option key={m.id} value={m.id}>
            {m.name}
          </option>
        ))}
      </Select>
      <Select aria-label={t.report.filterType} value={params.type} onChange={(e) => go({ type: e.target.value })}>
        <option value="">{t.report.filterType}: {t.common.all}</option>
        {paymentTypes.map((p) => (
          <option key={p} value={p}>
            {t.paymentTypes[p] ?? p}
          </option>
        ))}
      </Select>
    </div>
  );
}

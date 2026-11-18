import { Suspense } from "react";
import { Card, PageTitle, Skeleton } from "@/components/ui";
import { getT } from "@/i18n/server";
import { getContext } from "@/lib/context";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/money";
import { AddServiceForm, RemoveServiceButton } from "./service-forms";

export default async function ServicesPage() {
  const t = await getT();
  return (
    <>
      <PageTitle>{t.services.title}</PageTitle>
      <Suspense fallback={<Skeleton lines={4} />}>
        <Services />
      </Suspense>
    </>
  );
}

async function Services() {
  const t = await getT();
  const { user } = await getContext();
  const services = await db.servicePrice.findMany({
    where: { userId: user.id },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });

  return (
    <>
      <p className="text-sm text-muted">{t.services.hint}</p>
      <Card className="flex flex-col divide-y divide-border py-1">
        {services.length === 0 && <p className="py-3 text-center text-sm text-muted">{t.services.empty}</p>}
        {services.map((s) => (
          <div key={s.id} className="flex items-center justify-between gap-3 py-2">
            <div className="min-w-0">
              <div className="truncate font-medium">{s.name}</div>
              <div className="tabular text-sm text-muted">{formatMoney(s.amount, s.currency, t.lang)}</div>
            </div>
            <RemoveServiceButton id={s.id} name={s.name} />
          </div>
        ))}
      </Card>
      <Card>
        <AddServiceForm />
      </Card>
    </>
  );
}

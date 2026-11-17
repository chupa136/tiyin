import { Suspense } from "react";
import { Card, Skeleton } from "@/components/ui";
import { t } from "@/i18n";
import { requireAdmin } from "@/lib/admin";
import { formatDateTime } from "@/lib/dates";
import { orgsWithPeople, sentNotifications } from "@/lib/notifications";
import { NotifyForm } from "./notify-form";

export default function AdminNotifyPage() {
  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight">{t.admin.notifyTitle}</h1>
      <p className="text-sm text-muted">{t.admin.notifyHint}</p>
      <Suspense fallback={<Skeleton lines={6} />}>
        <Notify />
      </Suspense>
    </>
  );
}

async function Notify() {
  await requireAdmin();
  const [orgs, sent] = await Promise.all([orgsWithPeople(), sentNotifications()]);

  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Card>
        <NotifyForm
          orgs={orgs.map((o) => ({
            id: o.id,
            label: `${o.business.name} · ${o.name}`,
            people: o.memberships.map((m) => ({ id: m.user.id, name: m.user.name, login: m.user.login, role: m.role })),
          }))}
        />
      </Card>
      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">{t.admin.notifyHistory}</h2>
        {sent.length === 0 && <Card className="text-center text-muted">{t.notifications.empty}</Card>}
        {sent.map((n) => (
          <Card key={n.id} className="flex flex-col gap-1 py-3">
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-semibold">{n.title}</span>
              <span className="shrink-0 text-xs text-muted">{formatDateTime(n.createdAt)}</span>
            </div>
            <p className="line-clamp-3 whitespace-pre-wrap text-sm">{n.body}</p>
            <div className="flex flex-wrap justify-between gap-2 text-xs text-muted">
              <span>{n.audience}</span>
              <span>{t.admin.notifyRead(n.read, n.total)}</span>
            </div>
          </Card>
        ))}
      </section>
    </div>
  );
}

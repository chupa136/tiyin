import { Suspense } from "react";
import { Card, Skeleton } from "@/components/ui";
import { getT } from "@/i18n/server";
import { requireAdmin } from "@/lib/admin";
import { formatDateTime } from "@/lib/dates";
import { orgsWithPeople, sentNotifications } from "@/lib/notifications";
import { NotifyForm } from "./notify-form";
import { SentNotification } from "./sent-item";

export default async function AdminNotifyPage() {
  const t = await getT();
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
  const t = await getT();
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
          <SentNotification
            key={n.id}
            n={{ id: n.id, title: n.title, body: n.body, audience: n.audience, when: formatDateTime(n.createdAt, t.lang), read: n.read, total: n.total }}
          />
        ))}
      </section>
    </div>
  );
}

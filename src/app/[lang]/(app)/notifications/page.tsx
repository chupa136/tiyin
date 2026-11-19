import { Suspense } from "react";
import { Card, PageTitle, Skeleton } from "@/components/ui";
import { getT } from "@/i18n/server";
import { getContext } from "@/lib/context";
import { formatDateTime } from "@/lib/dates";
import { listNotifications } from "@/lib/notifications";
import { NotificationList } from "./notification-list";

export default async function NotificationsPage() {
  const t = await getT();
  return (
    <>
      <PageTitle>{t.notifications.title}</PageTitle>
      <Suspense fallback={<Skeleton lines={4} />}>
        <Notifications />
      </Suspense>
    </>
  );
}

async function Notifications() {
  const t = await getT();
  const { user } = await getContext();
  const items = await listNotifications(user.id);

  if (items.length === 0) return <Card className="text-center text-muted">{t.notifications.empty}</Card>;

  return (
    <>
      {/* Открыл список — всё прочитано: колокольчик гаснет, новые помечены «Новое», пока список на экране (Ж8) */}
      <NotificationList
        items={items.map((i) => ({
          id: i.id,
          title: i.notification.title,
          body: i.notification.body,
          href: i.notification.href,
          kind: i.notification.kind,
          system: i.notification.system,
          at: formatDateTime(i.notification.createdAt, t.lang),
          unread: !i.readAt,
        }))}
      />
    </>
  );
}

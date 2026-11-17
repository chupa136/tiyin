import { Suspense } from "react";
import { Card, PageTitle, Skeleton } from "@/components/ui";
import { t } from "@/i18n";
import { getContext } from "@/lib/context";
import { formatDateTime } from "@/lib/dates";
import { listNotifications } from "@/lib/notifications";
import { MarkRead } from "./mark-read";

export default function NotificationsPage() {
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
  const { user } = await getContext();
  const items = await listNotifications(user.id);
  const unread = items.filter((i) => !i.readAt).length;

  if (items.length === 0) return <Card className="text-center text-muted">{t.notifications.empty}</Card>;

  return (
    <>
      {/* Открыл список — всё прочитано (цифра на колокольчике пропадёт) */}
      {unread > 0 && <MarkRead />}
      <ul className="flex flex-col gap-2">
        {items.map((i) => (
          <li
            key={i.id}
            className={`flex flex-col gap-1 rounded-3xl border bg-surface px-4 py-3 shadow-card ${
              i.readAt ? "border-border" : "border-accent/50"
            }`}
          >
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-semibold">
                {!i.readAt && <span className="mr-1.5 inline-block size-2 rounded-full bg-accent align-middle" />}
                {i.notification.title}
              </span>
              <span className="shrink-0 text-xs text-muted">{formatDateTime(i.notification.createdAt)}</span>
            </div>
            <p className="whitespace-pre-wrap break-words text-sm">{i.notification.body}</p>
            <span className="text-xs text-muted">{t.notifications.fromAdmin}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

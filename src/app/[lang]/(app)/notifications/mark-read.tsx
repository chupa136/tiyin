"use client";

import { useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { getUnread, markAllSeen, subscribeUnread } from "@/lib/notify-store";
import { markAllReadAction } from "./actions";

/**
 * Пока список на экране: непрочитанные из ответа сервера отмечаются прочитанными (запись — действием,
 * а не во время рендера). unreadKey меняется, когда сервер прислал новые непрочитанные, — отмечаем снова.
 * Пришло новое, пока человек смотрит список, — список обновляется сам (TZ 12е Ж8).
 */
export function useMarkRead(unreadKey: string) {
  const router = useRouter();
  const count = useSyncExternalStore(
    subscribeUnread,
    () => getUnread()?.count ?? 0,
    () => 0,
  );

  useEffect(() => {
    if (unreadKey) void markAllSeen(markAllReadAction, unreadKey.split(","));
  }, [unreadKey]);

  useEffect(() => {
    // Живое значение, а не из рендера: эффект выше только что погасил колокольчик — тогда обновлять нечего
    if (count > 0 && (getUnread()?.count ?? 0) > 0) router.refresh();
  }, [count, router]);
}

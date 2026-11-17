"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { Icon } from "@/components/icons";
import { t } from "@/i18n";
import {
  dismissBanner,
  getDismissed,
  getUnread,
  pollSoon,
  seedUnread,
  subscribeUnread,
  type UnreadState,
} from "@/lib/notify-store";

/** Текущее состояние: с сервера при загрузке, дальше — из опроса. */
function useUnread(initial: UnreadState): UnreadState {
  seedUnread(initial);
  return useSyncExternalStore(subscribeUnread, () => getUnread() ?? initial, () => initial);
}

/** Колокольчик: есть непрочитанные — светится зелёным и показывает цифру. */
export function NotificationBell({ initial }: { initial: UnreadState }) {
  const { count } = useUnread(initial);
  const pathname = usePathname();
  // На самом списке не спрашиваем: там всё помечается прочитанным, старый ответ вернул бы цифру
  useEffect(() => {
    if (pathname !== "/notifications") pollSoon();
  }, [pathname]);
  return (
    <Link
      href="/notifications"
      aria-label={count ? `${t.notifications.bell}. ${t.notifications.unread(count)}` : t.notifications.bell}
      className={`relative flex size-10 items-center justify-center rounded-full transition active:scale-90 ${
        count ? "bg-accent/15 text-accent ring-2 ring-accent/60 bell-glow" : "text-muted active:bg-surface-2"
      }`}
    >
      <Icon name="bell" className="size-[22px]" strokeWidth={count ? 2.2 : 1.9} />
      {count > 0 && (
        <span className="tabular absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold leading-none text-accent-foreground">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}

/** Зелёная полоса под шапкой, пока есть новое уведомление: видно, даже если работаешь на другом экране. */
export function NotificationBanner({ initial }: { initial: UnreadState }) {
  const { count, latest } = useUnread(initial);
  const dismissed = useSyncExternalStore(subscribeUnread, getDismissed, () => null);
  const pathname = usePathname();
  if (!count || !latest || dismissed === latest.id || pathname === "/notifications") return null;

  return (
    <div className="px-4 pt-3">
      <div role="status" className="flex items-center gap-2 rounded-2xl bg-accent px-3 py-2 text-sm text-accent-foreground shadow-card">
        <Icon name="bell" className="size-5 shrink-0" />
        <Link href="/notifications" className="min-w-0 flex-1">
          <span className="block text-xs opacity-80">{t.notifications.newOne}</span>
          <span className="block truncate font-semibold">{latest.title}</span>
        </Link>
        <Link href="/notifications" className="shrink-0 rounded-full bg-white/20 px-3 py-1 font-semibold">
          {t.notifications.open}
        </Link>
        <button
          type="button"
          onClick={() => dismissBanner(latest.id)}
          aria-label={t.notifications.dismiss}
          className="shrink-0 px-1 text-lg leading-none opacity-80"
        >
          ×
        </button>
      </div>
    </div>
  );
}

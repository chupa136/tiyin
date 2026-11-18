"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, useTransition } from "react";
import { answerPayoutAction } from "@/app/[lang]/(app)/actions";
import { Icon } from "@/components/icons";
import { useT } from "@/i18n/client";
import { formatMoney } from "@/lib/money";
import {
  dismissBanner,
  payoutAnswered,
  getDismissed,
  getUnread,
  pollSoon,
  seedUnread,
  subscribeUnread,
  type PendingPayout,
  type UnreadState,
} from "@/lib/notify-store";

/** Текущее состояние: с сервера при загрузке, дальше — из опроса. */
function useUnread(initial: UnreadState): UnreadState {
  seedUnread(initial);
  return useSyncExternalStore(subscribeUnread, () => getUnread() ?? initial, () => initial);
}

/** Колокольчик: есть непрочитанные — светится зелёным и показывает цифру. */
export function NotificationBell({ initial }: { initial: UnreadState }) {
  const t = useT();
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
  const t = useT();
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

/**
 * Зелёная табличка «Владелец отправил вам 5 000 сом — Получил / Не получал».
 * Видна на любом экране, пока сотрудник не ответит (TZ 12в п. 3).
 */
export function PayoutBanner({ initial }: { initial: UnreadState }) {
  const { payouts } = useUnread(initial);
  if (payouts.length === 0) return null;
  return (
    <div className="flex flex-col gap-2 px-4 pt-3">
      {payouts.map((p) => (
        <PayoutItem key={p.id} p={p} />
      ))}
    </div>
  );
}

function PayoutItem({ p }: { p: PendingPayout }) {
  const t = useT();
  const [pending, start] = useTransition();
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;
  const answer = (accept: boolean) => {
    if (!accept && !window.confirm(t.payoutBanner.confirmReject)) return;
    start(async () => {
      await answerPayoutAction(p.id, accept);
      setHidden(true);
      payoutAnswered(p.id);
    });
  };
  const btn = "min-h-10 flex-1 rounded-xl px-3 text-sm font-semibold transition active:scale-95 disabled:opacity-50";
  return (
    <div role="status" className="flex flex-col gap-2 rounded-2xl bg-accent px-3 py-3 text-accent-foreground shadow-card">
      <span className="font-semibold">{t.payoutBanner.text(p.from, formatMoney(p.amount, p.currency))}</span>
      <div className="flex gap-2">
        <button type="button" disabled={pending} onClick={() => answer(true)} className={`${btn} bg-white text-accent`}>
          {t.payoutBanner.accept}
        </button>
        <button type="button" disabled={pending} onClick={() => answer(false)} className={`${btn} bg-white/20`}>
          {t.payoutBanner.reject}
        </button>
      </div>
    </div>
  );
}

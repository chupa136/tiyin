"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { answerPayoutAction } from "@/app/[lang]/(app)/actions";
import { askConfirm } from "@/components/app-dialog";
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
 * После «Получил(а)» — короткая строка со ссылкой в «Мои деньги» нужной точки (TZ 12е Ж1).
 */
type Answered = { id: string; text: string; href: string | null };

export function PayoutBanner({ initial }: { initial: UnreadState }) {
  const { payouts } = useUnread(initial);
  // Живёт в баннере, а не в карточке: карточка исчезает из списка сразу после ответа
  const [answered, setAnswered] = useState<Answered[]>([]);
  if (payouts.length === 0 && answered.length === 0) return null;
  const close = (id: string) => setAnswered((a) => a.filter((x) => x.id !== id));
  return (
    <div className="flex flex-col gap-2 px-4 pt-3">
      {answered.map((a) => (
        <AnsweredLine key={a.id} a={a} onClose={() => close(a.id)} />
      ))}
      {payouts.map((p) => (
        <PayoutItem key={p.id} p={p} onAnswered={(a) => setAnswered((list) => [...list.filter((x) => x.id !== a.id), a])} />
      ))}
    </div>
  );
}

function AnsweredLine({ a, onClose }: { a: Answered; onClose: () => void }) {
  const t = useT();
  return (
    <div
      role="status"
      className={`flex items-center gap-2 rounded-2xl px-3 py-2 text-sm shadow-card ${
        a.href ? "bg-accent/10 text-foreground" : "bg-warning/10 text-warning"
      }`}
    >
      <span className="min-w-0 flex-1 break-words font-medium">{a.text}</span>
      {a.href && (
        <Link href={a.href} onClick={onClose} className="shrink-0 rounded-full bg-accent px-3 py-1 font-semibold text-accent-foreground">
          {t.payoutBanner.open}
        </Link>
      )}
      <button type="button" onClick={onClose} aria-label={t.notifications.dismiss} className="shrink-0 px-1 text-lg leading-none opacity-70">
        ×
      </button>
    </div>
  );
}

function PayoutItem({ p, onAnswered }: { p: PendingPayout; onAnswered: (a: Answered) => void }) {
  const t = useT();
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  const amount = formatMoney(p.amount, p.currency, t.lang);
  const answer = async (accept: boolean) => {
    if (
      !accept &&
      !(await askConfirm({ text: t.payoutBanner.confirmReject, ok: t.payoutBanner.reject, cancel: t.common.back, tone: "danger" }))
    )
      return;
    setFailed(false);
    start(async () => {
      let ok: boolean;
      try {
        ok = (await answerPayoutAction(p.id, accept)).ok;
      } catch {
        // Нет сети или сервер не ответил — карточка остаётся, можно нажать ещё раз
        setFailed(true);
        return;
      }
      // Не прошло: выплату успели изменить/удалить — говорим об этом, а не прячем молча (TZ 12е Ж1)
      if (!ok) onAnswered({ id: p.id, text: t.payoutBanner.gone, href: null });
      else if (accept) onAnswered({ id: p.id, text: t.payoutBanner.accepted(amount), href: `/my-pay?org=${p.orgId}` });
      payoutAnswered(p.id);
    });
  };
  // Светло-зелёная карточка (TZ 12д Г1): сумма крупно, от кого, комментарий; «Получил(а)» — главная кнопка
  return (
    <div role="status" className="flex flex-col gap-3 rounded-3xl border border-accent/30 bg-accent/10 p-4 shadow-card">
      <div className="flex items-start gap-3">
        <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent">
          <Icon name="wallet" className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-sm text-muted">{t.payoutBanner.from(p.from)}</div>
          <div className="tabular text-2xl font-bold tracking-tight text-accent">{amount}</div>
          <div className="text-xs text-muted">{t.payoutBanner.org(p.org)}</div>
          {p.comment && <div className="mt-1 break-words text-sm">{p.comment}</div>}
        </div>
      </div>
      {failed && <p className="text-sm text-danger">{t.common.error}</p>}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() => void answer(false)}
          className="min-h-11 rounded-2xl border border-border bg-surface text-sm font-semibold text-muted transition active:scale-95 disabled:opacity-50"
        >
          {t.payoutBanner.reject}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => void answer(true)}
          className="min-h-11 rounded-2xl bg-accent text-sm font-semibold text-accent-foreground shadow-card transition active:scale-95 disabled:opacity-50"
        >
          {pending ? t.common.loading : t.payoutBanner.accept}
        </button>
      </div>
    </div>
  );
}

/**
 * Следит за «отпечатком» ролей и подписки из опроса: админ поменял роль или продлил оплату —
 * экран обновляется сам, без перезахода (TZ 12д А3, А4).
 */
export function ContextWatcher({ initial }: { initial: UnreadState }) {
  const { stamp } = useUnread(initial);
  const router = useRouter();
  const seen = useRef(initial.stamp);
  useEffect(() => {
    if (stamp === seen.current) return;
    seen.current = stamp;
    router.refresh();
  }, [stamp, router]);
  return null;
}

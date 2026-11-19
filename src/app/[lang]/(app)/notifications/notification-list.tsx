"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon, type IconName } from "@/components/icons";
import { useT } from "@/i18n/client";
import { markAllSeen, wasMarkedRead } from "@/lib/notify-store";
import { markAllReadAction } from "./actions";
import { useMarkRead } from "./mark-read";

export type NotificationItem = {
  id: string;
  title: string;
  body: string;
  /** Куда ведёт (приглашение → «Приглашения», выплата → «Мои деньги») */
  href: string | null;
  /** Вид служебного уведомления (выплата получена/удалена/…) — от него цвет; null — обычное */
  kind: string | null;
  /** Служебное от приложения, а не рассылка админа */
  system: boolean;
  at: string;
  unread: boolean;
};

/**
 * Цвет по смыслу (TZ 12е Ж10): получено/новая выплата — зелёный, изменена — синий,
 * «не получал(а)» — жёлтый, удалена — красный. Остальные — как раньше.
 */
const TONES: Record<string, { icon: IconName; text: string; stripe: string; badge: string }> = {
  payout_new: { icon: "wallet", text: "text-accent", stripe: "bg-accent", badge: "bg-accent/15 text-accent" },
  payout_accepted: { icon: "check", text: "text-accent", stripe: "bg-accent", badge: "bg-accent/15 text-accent" },
  payout_changed: { icon: "pencil", text: "text-info", stripe: "bg-info", badge: "bg-info/15 text-info" },
  payout_rejected: { icon: "cross", text: "text-warning", stripe: "bg-warning", badge: "bg-warning/15 text-warning" },
  payout_deleted: { icon: "trash", text: "text-danger", stripe: "bg-danger", badge: "bg-danger/15 text-danger" },
};

/**
 * Список уведомлений. «Новое» — то, что пришло непрочитанным за ЭТОТ заход на страницу.
 *
 * Причина бага Ж8: Next сохраняет страницу при уходе (Activity) вместе с состоянием, и набор «Новое»
 * с первого захода оставался навсегда, а пришедшее позже в него не попадало. Теперь набор привязан
 * к заходу (bfcacheId меняется при переходе по ссылке, но не при обновлении данных) и пополняется
 * из каждого ответа сервера. То, что уже отмечено прочитанным, «Новым» снова не станет,
 * даже если на экране на миг остался старый ответ.
 */
export function NotificationList({ items }: { items: NotificationItem[] }) {
  const t = useT();
  const { bfcacheId } = useRouter();
  const unreadIds = items.filter((i) => i.unread).map((i) => i.id);
  useMarkRead(unreadIds.join(","));

  const incoming = unreadIds.filter((id) => !wasMarkedRead(id));
  const [view, setView] = useState(() => ({ visit: bfcacheId, fresh: new Set(incoming) }));
  let fresh = view.fresh;
  if (view.visit !== bfcacheId) {
    // Новый заход — прошлые отметки «Новое» не переносим
    fresh = new Set(incoming);
    setView({ visit: bfcacheId, fresh });
  } else if (incoming.some((id) => !fresh.has(id))) {
    // Пришло новое, пока список на экране
    fresh = new Set([...fresh, ...incoming]);
    setView({ visit: bfcacheId, fresh });
  }
  const showNew = fresh.size > 0;

  // «Прочитать все» снимает отметки «Новое» с того, что на экране
  const readAll = () => {
    setView({ visit: bfcacheId, fresh: new Set() });
    void markAllSeen(markAllReadAction);
  };

  return (
    <>
      {showNew && (
        <button
          type="button"
          onClick={readAll}
          className="self-end rounded-full border border-border bg-surface px-3 py-1.5 text-sm font-semibold text-accent shadow-card transition active:scale-95"
        >
          <span className="flex items-center gap-1.5">
            <Icon name="check" className="size-4" strokeWidth={2.4} />
            {t.notifications.readAll}
          </span>
        </button>
      )}
      <ul className="flex flex-col gap-2">
        {items.map((i) => {
          const isNew = fresh.has(i.id);
          const tone = i.kind ? TONES[i.kind] : undefined;
          const lines = i.body.split("\n").filter((l) => l.trim() !== "");
          return (
            <li
              key={i.id}
              data-kind={i.kind ?? undefined}
              className={`relative flex flex-col gap-1 overflow-hidden rounded-3xl border px-4 py-3 shadow-card ${
                isNew ? "border-accent bg-accent/10" : "border-border bg-surface"
              }`}
            >
              {tone && <span aria-hidden className={`absolute inset-y-0 left-0 w-1.5 ${tone.stripe}`} />}
              <div className="flex items-start justify-between gap-3">
                <span className={`flex min-w-0 items-center gap-2 font-semibold ${tone?.text ?? ""}`}>
                  {tone && (
                    <span aria-hidden className={`flex size-7 shrink-0 items-center justify-center rounded-full ${tone.badge}`}>
                      <Icon name={tone.icon} className="size-4" strokeWidth={2.2} />
                    </span>
                  )}
                  <span className="min-w-0 break-words">{i.title}</span>
                </span>
                <span className="shrink-0 pt-0.5 text-xs text-muted">{i.at}</span>
              </div>
              {/* Каждая строка отдельно: «Сотрудник: …», ниже — кто что сделал, ниже — комментарий */}
              <div className="flex flex-col gap-0.5">
                {lines.map((line, n) => (
                  <p key={n} className="whitespace-pre-wrap break-words text-sm">
                    {line}
                  </p>
                ))}
              </div>
              {i.href && (
                <Link href={i.href} className="self-start rounded-xl border border-accent/30 px-3 py-1.5 text-sm font-semibold text-accent">
                  {t.notifications.open}
                </Link>
              )}
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-muted">{i.system ? t.notifications.auto : t.notifications.fromAdmin}</span>
                {isNew && (
                  <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-accent-foreground">
                    {t.notifications.newBadge}
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}

"use client";

import Link from "next/link";
import { useState } from "react";
import { useT } from "@/i18n/client";

export type NotificationItem = {
  id: string;
  title: string;
  body: string;
  /** Куда ведёт (приглашение → «Приглашения», выплата → «Мои деньги») */
  href: string | null;
  /** Служебное от приложения, а не рассылка админа */
  system: boolean;
  at: string;
  unread: boolean;
};

/**
 * Список уведомлений. Те, что были непрочитанными при открытии, помечены зелёным «Новое» —
 * и остаются помеченными, пока человек на странице (на сервере они уже отмечены прочитанными).
 */
export function NotificationList({ items }: { items: NotificationItem[] }) {
  const t = useT();
  const [fresh] = useState(() => new Set(items.filter((i) => i.unread).map((i) => i.id)));
  return (
    <ul className="flex flex-col gap-2">
      {items.map((i) => {
        const isNew = fresh.has(i.id);
        return (
          <li
            key={i.id}
            className={`flex flex-col gap-1 rounded-3xl border px-4 py-3 shadow-card ${
              isNew ? "border-accent bg-accent/10" : "border-border bg-surface"
            }`}
          >
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-semibold">{i.title}</span>
              <span className="shrink-0 text-xs text-muted">{i.at}</span>
            </div>
            <p className="whitespace-pre-wrap break-words text-sm">{i.body}</p>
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
  );
}

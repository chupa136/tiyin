"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useOffline } from "next/offline";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Badge } from "@/components/ui";
import { t } from "@/i18n";
import { formatTime } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import {
  discard,
  flushOutbox,
  getOutboxServerSnapshot,
  getOutboxSnapshot,
  subscribeOutbox,
  type OutboxItem,
} from "@/lib/outbox";

/** Отчёты из очереди этого пользователя (на других пользователей телефона не смотрим). */
export function useOutbox(userId: string): OutboxItem[] {
  const all = useSyncExternalStore(subscribeOutbox, getOutboxSnapshot, getOutboxServerSnapshot);
  return useMemo(() => all.filter((i) => i.userId === userId), [all, userId]);
}

const RETRY_MS = 30_000;

/**
 * Полоса под шапкой + фоновая отправка очереди: при открытии, при появлении сети,
 * раз в 30 с пока есть что отправлять (на iPhone нет фоновой синхронизации).
 */
export function OutboxSync({ userId }: { userId: string }) {
  const router = useRouter();
  const offline = useOffline();
  const items = useOutbox(userId);
  const [sending, setSending] = useState(false);
  const waiting = items.filter((i) => !i.rejected).length;
  const rejected = items.length - waiting;

  // Фоновая отправка (без setState — её зовут эффекты)
  async function sync() {
    const results = await flushOutbox(userId);
    if ([...results.values()].includes("sent")) router.refresh();
  }

  async function sendNow() {
    setSending(true);
    await sync();
    setSending(false);
  }

  // При открытии и при возврате сети
  useEffect(() => {
    if (!offline) void sync();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sync зависит только от userId
  }, [offline, userId]);

  useEffect(() => {
    const onOnline = () => void sync();
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- см. выше
  }, [userId]);

  useEffect(() => {
    if (waiting === 0) return;
    const id = window.setInterval(() => void sync(), RETRY_MS);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- см. выше
  }, [waiting, userId]);

  if (!offline && waiting === 0 && rejected === 0) return null;

  return (
    <div className="flex flex-col gap-1 px-4 pt-3">
      {offline && (
        <div role="status" className="rounded-2xl bg-surface-2 px-3 py-2 text-center text-sm font-medium text-muted">
          {t.outbox.offline}
        </div>
      )}
      {waiting > 0 && (
        <div role="status" className="flex items-center justify-between gap-3 rounded-2xl bg-warning/10 px-3 py-2 text-sm font-medium text-warning">
          <span>⏳ {t.outbox.waiting(waiting)}</span>
          <button
            type="button"
            onClick={() => void sendNow()}
            disabled={sending || offline}
            className="shrink-0 rounded-full bg-warning/15 px-3 py-1 font-semibold active:scale-95 disabled:opacity-50"
          >
            {sending ? t.outbox.sending : t.outbox.sendNow}
          </button>
        </div>
      )}
      {rejected > 0 && (
        <Link href="/reports" className="rounded-2xl bg-danger/10 px-3 py-2 text-center text-sm font-medium text-danger">
          {t.outbox.rejected(rejected)}
        </Link>
      )}
    </div>
  );
}

/** «Ещё не отправлены» — сверху списка своих отчётов. */
export function PendingReports({ userId, showMaster = false }: { userId: string; showMaster?: boolean }) {
  const items = useOutbox(userId);
  if (items.length === 0) return null;

  return (
    <section className="flex flex-col gap-2">
      <h2 className="px-1 font-semibold">{t.outbox.title}</h2>
      <ul className="flex flex-col gap-2">
        {items.map((i) => (
          <li
            key={i.id}
            className="flex flex-col gap-1 rounded-3xl border border-dashed border-warning/50 bg-surface px-4 py-3"
          >
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-sm text-muted">
                {formatTime(new Date(i.payload.deviceCreatedAt))} ·{" "}
                {t.paymentTypes[i.payload.paymentType] ?? i.payload.paymentType} · {i.orgName}
                {showMaster && <> · <span className="text-foreground">{i.masterName}</span></>}
              </span>
              <span className="tabular text-lg font-semibold">{formatMoney(i.payload.amount, i.payload.currency)}</span>
            </div>
            {i.payload.comment && <span className="truncate text-sm">{i.payload.comment}</span>}
            <div className="flex flex-wrap items-center gap-2">
              {i.rejected ? <Badge tone="danger">{t.outbox.rejectedBadge}</Badge> : <Badge tone="warning">⏳ {t.outbox.onPhone}</Badge>}
              {i.photo && <Badge>📷 {t.photo.badge}</Badge>}
              {i.rejected && (
                <button
                  type="button"
                  className="ml-auto text-sm font-medium text-danger underline"
                  onClick={() => window.confirm(t.outbox.discardConfirm) && void discard(i.id)}
                >
                  {t.outbox.discard}
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

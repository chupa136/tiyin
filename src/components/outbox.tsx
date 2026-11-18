"use client";

import { askConfirm } from "@/components/app-dialog";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useOffline } from "next/offline";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Badge } from "@/components/ui";
import { useT } from "@/i18n/client";
import { formatDateTime, formatTime } from "@/lib/dates";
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

/** Пока есть что отправлять — пробовать так часто (запрос маленький; без сети падает сразу). */
const RETRY_MS = 10_000;

/**
 * Полоса под шапкой + фоновая отправка очереди: при открытии, при появлении сети, при возврате
 * в приложение (iPhone замораживает свёрнутую страницу вместе с таймерами), и раз в 10 с, пока есть
 * что отправлять. Фоновой синхронизации на iPhone нет.
 */
export function OutboxSync({ userId }: { userId: string }) {
  const t = useT();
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
    const onVisible = () => {
      if (document.visibilityState === "visible") void sync();
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("focus", onOnline);
    window.addEventListener("pageshow", onOnline);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("focus", onOnline);
      window.removeEventListener("pageshow", onOnline);
      document.removeEventListener("visibilitychange", onVisible);
    };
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
  const t = useT();
  const items = useOutbox(userId);
  if (items.length === 0) return null;

  return (
    <section className="flex flex-col gap-2">
      <h2 className="px-1 font-semibold">{t.outbox.title}</h2>
      <ul className="flex flex-col gap-2">
        {items.map((i) => (
          <PendingItem key={i.id} item={i} showMaster={showMaster} />
        ))}
      </ul>
    </section>
  );
}

/** Фото из очереди (Blob на телефоне) — ссылка живёт, пока элемент на экране. */
function BlobImage({ blob, alt }: { blob: Blob; alt: string }) {
  const ref = useRef<HTMLImageElement>(null);
  // Ссылку ставим прямо в <img>, без состояния: blob: URL живёт, пока картинка на экране
  useEffect(() => {
    const u = URL.createObjectURL(blob);
    if (ref.current) ref.current.src = u;
    return () => URL.revokeObjectURL(u);
  }, [blob]);
  return (
    // eslint-disable-next-line @next/next/no-img-element -- локальный blob: URL, next/image тут не нужен
    <img ref={ref} alt={alt} className="max-h-96 w-full rounded-2xl bg-surface-2 object-contain" />
  );
}

/** Неотправленный отчёт: нажатие раскрывает подробности и фото — смотреть можно, не дожидаясь сети. */
function PendingItem({ item: i, showMaster }: { item: OutboxItem; showMaster: boolean }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const created = new Date(i.payload.deviceCreatedAt);
  return (
    <li className="flex flex-col gap-2 rounded-3xl border border-dashed border-warning/50 bg-surface px-4 py-3">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex flex-col gap-1 text-left transition active:scale-[0.98]"
      >
        <div className="flex w-full items-baseline justify-between gap-3">
          <span className="text-sm text-muted">
            {formatTime(created, t.lang)} · {t.paymentTypes[i.payload.paymentType] ?? i.payload.paymentType} · {i.orgName}
            {showMaster && <> · <span className="text-foreground">{i.masterName}</span></>}
          </span>
          <span className="tabular text-lg font-semibold">{formatMoney(i.payload.amount, i.payload.currency, t.lang)}</span>
        </div>
        {!open && i.payload.comment && <span className="truncate text-sm">{i.payload.comment}</span>}
        <div className="flex flex-wrap items-center gap-2">
          {i.rejected ? <Badge tone="danger">{t.outbox.rejectedBadge}</Badge> : <Badge tone="warning">⏳ {t.outbox.onPhone}</Badge>}
          {i.photo && <Badge>📷 {t.photo.badge}</Badge>}
          <span className="ml-auto text-sm font-medium text-accent">{open ? t.outbox.hide : t.outbox.details}</span>
        </div>
      </button>

      {open && (
        <div className="flex flex-col gap-2 border-t border-border pt-2 text-sm">
          <div className="flex justify-between gap-3">
            <span className="text-muted">{t.outbox.createdAt}</span>
            <span>{formatDateTime(created, t.lang)}</span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-muted">{t.outbox.master}</span>
            <span>{i.masterName}</span>
          </div>
          {i.payload.comment && (
            <div className="flex flex-col gap-0.5">
              <span className="text-muted">{t.outbox.comment}</span>
              <span className="whitespace-pre-wrap break-words">{i.payload.comment}</span>
            </div>
          )}
          {i.photo ? <BlobImage blob={i.photo} alt={t.photo.badge} /> : <span className="text-muted">{t.outbox.noPhoto}</span>}
        </div>
      )}

      {i.rejected && (
        <button
          type="button"
          className="self-end text-sm font-medium text-danger underline"
          onClick={async () => (await askConfirm({ text: t.outbox.discardConfirm, ok: t.outbox.discard, tone: "danger" })) && void discard(i.id)}
        >
          {t.outbox.discard}
        </button>
      )}
    </li>
  );
}

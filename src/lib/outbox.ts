// Очередь отчётов на телефоне (TZ 8). Каждый новый отчёт сначала пишется сюда (IndexedDB),
// потом отправляется. Онлайн — сразу, офлайн — ждёт сети. Сервер идемпотентен по id,
// поэтому повторная отправка того же отчёта дубля не создаёт.
//
// Очередь общая для телефона, но каждый элемент помечен userId: отправляем только отчёты
// вошедшего пользователя (иначе чужой отчёт ушёл бы от его имени).

export type OutboxPayload = {
  id: string;
  organizationId: string;
  masterId?: string;
  amount: number;
  currency: string;
  paymentType: string;
  comment: string | null;
  deviceCreatedAt: string;
};

export type OutboxItem = {
  id: string;
  userId: string;
  payload: OutboxPayload;
  /** Подписи для списка «на телефоне», чтобы не ходить за ними в сеть. */
  orgName: string;
  masterName: string;
  photo: Blob | null;
  /** Отчёт уже на сервере, осталось фото. */
  reportSent: boolean;
  /** Сервер отказал (неверные данные / нет прав) — повторять бессмысленно, ждём решения человека. */
  rejected: boolean;
  createdAt: number;
};

const DB_NAME = "barber-kassa";
const STORE = "outbox";

// --- минимальная обёртка над IndexedDB (вместо пакета idb) ---

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "id" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error);
    };
  });
  return dbPromise;
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const req = fn(db.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

const getOne = (id: string) => tx<OutboxItem | undefined>("readonly", (s) => s.get(id) as IDBRequest<OutboxItem | undefined>);
const getAll = () => tx<OutboxItem[]>("readonly", (s) => s.getAll() as IDBRequest<OutboxItem[]>);
const put = (item: OutboxItem) => tx("readwrite", (s) => s.put(item));
const del = (id: string) => tx("readwrite", (s) => s.delete(id));

// --- подписка для интерфейса (useSyncExternalStore) ---

let snapshot: OutboxItem[] = [];
const listeners = new Set<() => void>();

async function reload() {
  try {
    snapshot = (await getAll()).sort((a, b) => b.createdAt - a.createdAt);
  } catch {
    snapshot = [];
  }
  listeners.forEach((l) => l());
}

export function subscribeOutbox(listener: () => void): () => void {
  listeners.add(listener);
  if (listeners.size === 1) void reload();
  return () => listeners.delete(listener);
}

export const getOutboxSnapshot = () => snapshot;
const EMPTY: OutboxItem[] = [];
export const getOutboxServerSnapshot = () => EMPTY;

// --- операции ---

export async function enqueue(item: Omit<OutboxItem, "reportSent" | "rejected" | "createdAt">): Promise<void> {
  await put({ ...item, reportSent: false, rejected: false, createdAt: Date.now() });
  await reload();
}

/** Удалить отчёт с телефона (только неотправленный — например, отклонённый сервером). */
export async function discard(id: string): Promise<void> {
  await del(id);
  await reload();
}

export type SendResult = "sent" | "pending" | "rejected" | "unauthorized";

async function sendOne(item: OutboxItem): Promise<SendResult> {
  if (!item.reportSent) {
    let res: Response;
    try {
      res = await fetch("/api/reports", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(item.payload),
      });
    } catch {
      return "pending"; // нет сети
    }
    if (res.status === 401) return "unauthorized";
    if (res.status >= 500) return "pending";
    if (!res.ok) {
      await put({ ...item, rejected: true });
      return "rejected";
    }
    item = { ...item, reportSent: true };
    if (item.photo) await put(item);
  }

  if (item.photo) {
    const body = new FormData();
    body.append("photo", item.photo, `${item.id}.jpg`);
    try {
      const res = await fetch(`/api/reports/${item.id}/photo`, { method: "POST", body });
      if (res.status === 401) return "unauthorized";
      // 5xx — повторим позже. 4xx — фото не принято (отчёт уже на сервере), повтор не поможет.
      if (res.status >= 500) return "pending";
    } catch {
      return "pending";
    }
  }

  await del(item.id);
  return "sent";
}

/** Паузы перед повтором одного отчёта внутри одной отправки. */
const RETRY_DELAYS_MS = [1500, 4000];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

let flushing: Promise<Map<string, SendResult>> | null = null;

/**
 * Отправить очередь текущего пользователя. Один запуск за раз; при обрыве сети — стоп до следующего раза.
 * Возвращает результат по каждому отчёту, который пытались отправить.
 */
export function flushOutbox(userId: string): Promise<Map<string, SendResult>> {
  // Уже отправляем — дождаться и пройти ещё раз: в очереди мог появиться новый отчёт.
  if (flushing) return flushing.then(() => flushOutbox(userId));
  flushing = (async () => {
    const results = new Map<string, SendResult>();
    try {
      const items = (await getAll())
        .filter((i) => i.userId === userId && !i.rejected)
        .sort((a, b) => a.createdAt - b.createdAt);
      for (const item of items) {
        let r = await sendOne(item);
        // Сеть только что вернулась (iPhone сообщает «online» раньше, чем она реально работает) —
        // пара повторов с паузой, прежде чем бросить очередь до следующего раза.
        for (let attempt = 0; r === "pending" && attempt < RETRY_DELAYS_MS.length; attempt++) {
          await sleep(RETRY_DELAYS_MS[attempt]);
          r = await sendOne((await getOne(item.id)) ?? item);
        }
        results.set(item.id, r);
        if (r === "pending" || r === "unauthorized") break;
      }
    } catch {
      // IndexedDB недоступна (приватный режим и т.п.) — нечего отправлять
    } finally {
      flushing = null;
      await reload();
    }
    return results;
  })();
  return flushing;
}

/** Сколько неотправленных отчётов лежит на телефоне (любых пользователей) — для предупреждения при выходе. */
export async function countPending(): Promise<number> {
  try {
    return (await getAll()).filter((i) => !i.rejected).length;
  } catch {
    return 0;
  }
}

/** Кэш страниц Service Worker'а (public/sw.js). Чистим при входе/выходе — там данные прошлого пользователя. */
export const PAGES_CACHE = "bk-pages-v1";

export async function clearPageCache(): Promise<void> {
  try {
    if ("caches" in window) await caches.delete(PAGES_CACHE);
  } catch {
    // не критично
  }
}

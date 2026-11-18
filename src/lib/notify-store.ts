// Непрочитанные уведомления на телефоне: общее состояние для колокольчика и зелёной полосы.
// Пока приложение открыто — спрашиваем сервер раз в 20 с, при переходе между экранами,
// при возврате в приложение и при появлении сети.

export type PendingPayout = {
  id: string;
  amount: number;
  currency: string;
  from: string;
  comment: string | null;
  orgId: string;
  org: string;
};
export type UnreadState = {
  count: number;
  /** Отпечаток ролей/подписки (src/lib/notifications.ts): изменился — экран обновляется сам */
  stamp: string;
  latest: { id: string; title: string } | null;
  payouts: PendingPayout[];
};

// Сумму могли изменить — табличка должна показать новую
const payoutKey = (s: UnreadState | null) => s?.payouts.map((p) => `${p.id}:${p.amount}:${p.currency}:${p.comment ?? ""}`).join(",") ?? "";

const POLL_MS = 20_000;
const MIN_GAP_MS = 4_000; // переходы между экранами не должны заваливать сервер запросами

let state: UnreadState | null = null;
let dismissedId: string | null = null; // полосу этого уведомления закрыли крестиком
const listeners = new Set<() => void>();
let timer: number | undefined;
let lastPoll = 0;

function emit() {
  listeners.forEach((l) => l());
}

/** Перешли на другой экран — проверить, не пришло ли новое (не чаще раза в 4 с). */
export function pollSoon() {
  if (Date.now() - lastPoll >= MIN_GAP_MS) void poll();
}

async function poll() {
  if (typeof navigator !== "undefined" && !navigator.onLine) return;
  lastPoll = Date.now();
  try {
    const res = await fetch("/api/notifications/unread", { cache: "no-store" });
    if (!res.ok) return;
    const next = (await res.json()) as UnreadState;
    if (
      next.count !== state?.count ||
      next.latest?.id !== state?.latest?.id ||
      next.stamp !== state?.stamp ||
      payoutKey(next) !== payoutKey(state)
    ) {
      state = next;
      emit();
    }
  } catch {
    // нет сети — спросим в следующий раз
  }
}

const onWake = () => {
  if (document.visibilityState === "visible") void poll();
};

export function subscribeUnread(listener: () => void): () => void {
  listeners.add(listener);
  if (listeners.size === 1) {
    timer = window.setInterval(() => void poll(), POLL_MS);
    document.addEventListener("visibilitychange", onWake);
    window.addEventListener("focus", onWake);
    window.addEventListener("online", onWake);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onWake);
      window.removeEventListener("focus", onWake);
      window.removeEventListener("online", onWake);
    }
  };
}

/** Состояние с сервера при загрузке страницы — до первого опроса. */
export function seedUnread(initial: UnreadState) {
  if (state === null) state = initial;
}

export function getUnread(): UnreadState | null {
  return state;
}

export function getDismissed(): string | null {
  return dismissedId;
}

export function dismissBanner(id: string) {
  dismissedId = id;
  emit();
}

/** Открыли список — всё прочитано. */
export function markUnreadSeen() {
  state = { count: 0, latest: null, stamp: state?.stamp ?? "", payouts: state?.payouts ?? [] };
  emit();
}

/** Ответили на выплату — табличка пропадает сразу, не дожидаясь опроса. */
export function payoutAnswered(id: string) {
  if (!state) return;
  state = { ...state, payouts: state.payouts.filter((p) => p.id !== id) };
  emit();
}

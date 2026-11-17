// Непрочитанные уведомления на телефоне: общее состояние для колокольчика и зелёной полосы.
// Пока приложение открыто — спрашиваем сервер раз в минуту, при возврате в приложение и при появлении сети.

export type UnreadState = { count: number; latest: { id: string; title: string } | null };

const POLL_MS = 60_000;

let state: UnreadState | null = null;
let dismissedId: string | null = null; // полосу этого уведомления закрыли крестиком
const listeners = new Set<() => void>();
let timer: number | undefined;

function emit() {
  listeners.forEach((l) => l());
}

async function poll() {
  if (typeof navigator !== "undefined" && !navigator.onLine) return;
  try {
    const res = await fetch("/api/notifications/unread", { cache: "no-store" });
    if (!res.ok) return;
    const next = (await res.json()) as UnreadState;
    if (next.count !== state?.count || next.latest?.id !== state?.latest?.id) {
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
  state = { count: 0, latest: null };
  emit();
}

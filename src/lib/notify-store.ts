// Непрочитанные уведомления на телефоне: общее состояние для колокольчика и зелёной полосы.
// Пока приложение открыто — спрашиваем сервер раз в 10 с, при переходе между экранами,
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

const POLL_MS = 10_000; // 12е Ж7: выплата и уведомление должны появляться быстро, без перехода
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
  const epoch = markEpoch;
  try {
    const res = await fetch("/api/notifications/unread", { cache: "no-store" });
    if (!res.ok) return;
    let next = (await res.json()) as UnreadState;
    if (marking > 0 || epoch !== markEpoch) next = { ...next, count: 0, latest: null };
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

let marking = 0; // сколько отметок «прочитано» ещё идут на сервер
const markedRead = new Set<string>(); // уведомления (id получателя), уже отмеченные прочитанными с этого телефона

/** Уже отмечено прочитанным — «Новым» в списке больше не показывать (TZ 12е Ж8). */
export function wasMarkedRead(id: string): boolean {
  return markedRead.has(id);
}
let markEpoch = 0; // меняется при каждой отметке: ответ опроса, начатого раньше, устарел

/**
 * Список открыт / «Прочитать все»: колокольчик гаснет сразу, сервер отмечает прочитанным.
 * Пока отметка в пути, ответ опроса (старый: на сервере ещё «непрочитано») цифру не возвращает (TZ 12е Ж8).
 */
export async function markAllSeen(save: () => Promise<void>, ids: string[] = []) {
  for (const id of ids) markedRead.add(id);
  marking++;
  markEpoch++;
  state = { count: 0, latest: null, stamp: state?.stamp ?? "", payouts: state?.payouts ?? [] };
  emit();
  try {
    await save();
  } finally {
    marking--;
  }
}

/** Ответили на выплату — табличка пропадает сразу, не дожидаясь опроса. */
export function payoutAnswered(id: string) {
  if (!state) return;
  state = { ...state, payouts: state.payouts.filter((p) => p.id !== id) };
  emit();
}

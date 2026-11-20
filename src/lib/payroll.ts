// Расчёт зарплаты (видит только владелец). Чистые функции без БД — легко проверять тестами.
//
// Ставка складывается из любых частей: % от выручки (своих клиентов или всей точки) + сумма за клиента
// + сумма за смену + оклад в месяц. У точки есть ставка «для всех», у человека может быть своя.
// Ставка действует с даты effectiveFrom: если владелец поменял 15-го, дни до 15-го считаются по старой.
//
// Смена = день, в который у человека была хотя бы одна оплата в этой точке.
// Валюты не смешиваем: процент считается отдельно в каждой валюте; суммы за клиента/смену/оклад — в сомах.
import { DEFAULT_CURRENCY } from "@/config/app";
import { addDays, type DayString } from "@/lib/dates";

export type PercentBase = "OWN" | "ORG";

export type RateValues = {
  /** Процент в сотых долях: 3050 = 30,5 % */
  percentBp: number;
  percentBase: PercentBase;
  /** Сомы в тыйынах */
  perClient: number;
  perShift: number;
  perMonth: number;
};

export type RateRow = RateValues & {
  id: string;
  /** null — ставка точки «для всех» */
  userId: string | null;
  /** Своя запись «снова как у всех» */
  useDefault: boolean;
  effectiveFrom: DayString;
};

/** Оплаты одного человека за один день в одной валюте (без удалённых). */
export type DayStat = { userId: string; day: DayString; currency: string; amount: number; count: number };

export type PayLine = {
  userId: string;
  clients: number;
  shifts: number;
  /** Выручка своих клиентов по валютам */
  revenue: Record<string, number>;
  /** Начислено по валютам (итог) */
  pay: Record<string, number>;
  parts: { percent: Record<string, number>; perClient: number; perShift: number; perMonth: number };
};

export const EMPTY_RATE: RateValues = { percentBp: 0, percentBase: "OWN", perClient: 0, perShift: 0, perMonth: 0 };

export function isEmptyRate(r: RateValues): boolean {
  return r.percentBp === 0 && r.perClient === 0 && r.perShift === 0 && r.perMonth === 0;
}

/**
 * Ставка человека на день: последняя своя (с датой ≤ день), если она не «как у всех»;
 * иначе последняя ставка точки. null — ставки ещё нет.
 */
export function rateFor(rows: RateRow[], userId: string, day: DayString): RateRow | null {
  let own: RateRow | null = null;
  let common: RateRow | null = null;
  for (const r of rows) {
    if (r.effectiveFrom > day) continue;
    if (r.userId === userId) {
      if (!own || r.effectiveFrom > own.effectiveFrom) own = r;
    } else if (r.userId === null) {
      if (!common || r.effectiveFrom > common.effectiveFrom) common = r;
    }
  }
  if (own && !own.useDefault) return own;
  return common;
}

function daysInMonth(day: DayString): number {
  const [y, m] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

const add = (rec: Record<string, number>, key: string, v: number) => {
  rec[key] = (rec[key] ?? 0) + v;
};

/**
 * Начисления за период [from, to] (включительно) для списка людей.
 * `stats` — оплаты всех людей точки по дням (нужны и для «% от всей точки»).
 */
export function computePayroll(
  userIds: string[],
  rows: RateRow[],
  stats: DayStat[],
  from: DayString,
  to: DayString,
): PayLine[] {
  // Индексы: (человек, день) → валюта → сумма/кол-во; день → валюта → выручка точки
  const own = new Map<string, Map<string, { amount: number; count: number }>>();
  const orgByDay = new Map<DayString, Record<string, number>>();
  for (const s of stats) {
    const k = `${s.userId}|${s.day}`;
    const byCur = own.get(k) ?? new Map();
    const prev = byCur.get(s.currency) ?? { amount: 0, count: 0 };
    byCur.set(s.currency, { amount: prev.amount + s.amount, count: prev.count + s.count });
    own.set(k, byCur);
    const day = orgByDay.get(s.day) ?? {};
    add(day, s.currency, s.amount);
    orgByDay.set(s.day, day);
  }

  return userIds.map((userId) => {
    const revenue: Record<string, number> = {};
    // База для процента копится по ставке, процент берём один раз — меньше ошибок округления
    const percentBase = new Map<string, { bp: number; byCur: Record<string, number> }>();
    let clients = 0;
    let shifts = 0;
    let perClient = 0;
    let perShift = 0;
    let perMonthExact = 0;

    for (let day = from; day <= to; day = addDays(day, 1)) {
      const mine = own.get(`${userId}|${day}`);
      let dayClients = 0;
      if (mine) {
        for (const [cur, v] of mine) {
          add(revenue, cur, v.amount);
          dayClients += v.count;
        }
      }
      clients += dayClients;
      const shift = dayClients > 0;
      if (shift) shifts++;

      const rate = rateFor(rows, userId, day);
      if (!rate) continue;

      if (rate.percentBp > 0) {
        const base = rate.percentBase === "ORG" ? orgByDay.get(day) ?? {} : Object.fromEntries([...(mine ?? [])].map(([c, v]) => [c, v.amount]));
        const acc = percentBase.get(rate.id) ?? { bp: rate.percentBp, byCur: {} };
        for (const [cur, amount] of Object.entries(base)) add(acc.byCur, cur, amount);
        percentBase.set(rate.id, acc);
      }
      perClient += dayClients * rate.perClient;
      if (shift) perShift += rate.perShift;
      perMonthExact += rate.perMonth / daysInMonth(day); // оклад копится по дням
    }

    const percent: Record<string, number> = {};
    for (const { bp, byCur } of percentBase.values()) {
      for (const [cur, amount] of Object.entries(byCur)) add(percent, cur, Math.round((amount * bp) / 10_000));
    }
    const perMonth = Math.round(perMonthExact);

    const pay: Record<string, number> = { ...percent };
    const fixed = perClient + perShift + perMonth;
    if (fixed) add(pay, DEFAULT_CURRENCY, fixed);

    return { userId, clients, shifts, revenue, pay, parts: { percent, perClient, perShift, perMonth } };
  });
}

/** «30» / «30,5» / «30.25» → сотые доли процента (3000 / 3050 / 3025). От 0 до 100. Иначе null. */
export function parsePercent(input: string): number | null {
  const s = input.trim().replace(",", ".").replace("%", "").trim();
  if (s === "") return 0;
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(s)) return null;
  const [whole, frac = ""] = s.split(".");
  const bp = Number(whole) * 100 + Number(frac.padEnd(2, "0"));
  return bp <= 10_000 ? bp : null;
}

/** 3050 → «30,5». */
export function formatPercent(bp: number): string {
  const whole = Math.floor(bp / 100);
  const frac = bp % 100;
  return frac ? `${whole},${String(frac).padStart(2, "0").replace(/0$/, "")}` : String(whole);
}

export type PayoutStatus = "PENDING" | "ACCEPTED" | "REJECTED";
export type PayoutLite = { amount: number; currency: string; status: PayoutStatus };

export type Balance = {
  /** Начислено за всё время */
  accrued: Record<string, number>;
  /** Подтверждено сотрудником */
  paid: Record<string, number>;
  /** Отправлено, сотрудник ещё не ответил */
  pending: Record<string, number>;
  /** Начислено − (подтверждённые + ждущие ответа). Отклонённые не вычитаются. */
  left: Record<string, number>;
};

/** Остаток по валютам. Ждущие ответа уже вычитаются — владелец сразу видит, сколько ещё должен. */
export function computeBalance(accrued: Record<string, number>, payouts: PayoutLite[]): Balance {
  const paid: Record<string, number> = {};
  const pending: Record<string, number> = {};
  const left: Record<string, number> = { ...accrued };
  for (const p of payouts) {
    if (p.status === "REJECTED") continue;
    add(p.status === "ACCEPTED" ? paid : pending, p.currency, p.amount);
    add(left, p.currency, -p.amount);
  }
  return { accrued: { ...accrued }, paid, pending, left };
}

/** Видит ли сотрудник свои деньги: своё решение владельца, иначе общее для точки. */
export function seesBalance(orgDefault: boolean, personal: boolean | null): boolean {
  return personal ?? orgDefault;
}

/** Выплаты за период (по дню выплаты, по Бишкеку): сколько выплачено (подтверждено) и сколько ждёт ответа. */
export function payoutsInPeriod(
  payouts: (PayoutLite & { day: string })[],
  from: string,
  to: string,
): { paid: Record<string, number>; pending: Record<string, number> } {
  const paid: Record<string, number> = {};
  const pending: Record<string, number> = {};
  for (const p of payouts) {
    if (p.day < from || p.day > to || p.status === "REJECTED") continue;
    add(p.status === "ACCEPTED" ? paid : pending, p.currency, p.amount);
  }
  return { paid, pending };
}

/** Сколько выплата уводит остаток в минус (0 — не уводит). left — остаток в этой валюте без неё. */
export function overLeft(left: number, amount: number): number {
  return amount > left ? amount - left : 0;
}

/**
 * Остаток по валютам делим на «должны» (плюс) и «переплата» (минус, по модулю) — TZ 12д:
 * «−131 580 сом» непонятно, «Переплата: 131 580 сом» — понятно.
 */
export function splitLeft(left: Record<string, number>): { owed: Record<string, number>; over: Record<string, number> } {
  const owed: Record<string, number> = {};
  const over: Record<string, number> = {};
  for (const [c, v] of Object.entries(left)) {
    if (v > 0) owed[c] = v;
    else if (v < 0) over[c] = -v;
  }
  return { owed, over };
}

/**
 * «Действует с» по умолчанию в окне ставки (TZ 12е Ж3).
 * Ставки ещё нет или она нулевая — с дня первого отчёта: первая ставка сразу считает всё, что уже внесено.
 * Была ненулевая — с сегодня: прошлое не пересчитывается, пока владелец сам не выберет дату раньше.
 * current — ставка, действующая сегодня (у человека — своя или «как у всех»).
 */
export function defaultRateStart(
  current: RateValues | null,
  firstReport: DayString | null,
  today: DayString,
): { day: DayString; fromFirstReport: boolean } {
  const noRate = !current || isEmptyRate(current);
  if (noRate && firstReport && firstReport < today) return { day: firstReport, fromFirstReport: true };
  return { day: today, fromFirstReport: false };
}

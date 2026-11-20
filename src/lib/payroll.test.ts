import { describe, expect, it } from "vitest";
import { computeBalance, computePayroll, defaultRateStart, formatPercent, parsePercent, rateFor, seesBalance, type DayStat, type RateRow } from "./payroll";

const rate = (p: Partial<RateRow> & Pick<RateRow, "id" | "effectiveFrom">): RateRow => ({
  userId: null,
  useDefault: false,
  percentBp: 0,
  percentBase: "OWN",
  perClient: 0,
  perShift: 0,
  perMonth: 0,
  ...p,
});

const stat = (userId: string, day: string, amount: number, count = 1, currency = "KGS"): DayStat => ({
  userId,
  day,
  currency,
  amount,
  count,
});

describe("rateFor", () => {
  const rows = [
    rate({ id: "all-1", effectiveFrom: "2026-11-01", percentBp: 3000 }),
    rate({ id: "all-2", effectiveFrom: "2026-11-15", percentBp: 4000 }),
    rate({ id: "a-own", userId: "a", effectiveFrom: "2026-11-10", percentBp: 5000 }),
    rate({ id: "a-back", userId: "a", effectiveFrom: "2026-11-20", useDefault: true }),
  ];
  it("ставка «для всех» и её смена с даты", () => {
    expect(rateFor(rows, "b", "2026-11-14")?.id).toBe("all-1");
    expect(rateFor(rows, "b", "2026-11-15")?.id).toBe("all-2");
  });
  it("своя ставка важнее общей; «как у всех» возвращает общую", () => {
    expect(rateFor(rows, "a", "2026-11-05")?.id).toBe("all-1");
    expect(rateFor(rows, "a", "2026-11-12")?.id).toBe("a-own");
    expect(rateFor(rows, "a", "2026-11-16")?.id).toBe("a-own");
    expect(rateFor(rows, "a", "2026-11-21")?.id).toBe("all-2");
  });
  it("до первой ставки — нет ставки", () => {
    expect(rateFor(rows, "b", "2026-10-31")).toBeNull();
  });
});

describe("computePayroll", () => {
  it("процент от своих клиентов", () => {
    const [line] = computePayroll(
      ["a"],
      [rate({ id: "r", effectiveFrom: "2026-11-01", percentBp: 4000 })],
      [stat("a", "2026-11-02", 100_000, 2), stat("b", "2026-11-02", 500_000)],
      "2026-11-01",
      "2026-11-30",
    );
    expect(line.revenue).toEqual({ KGS: 100_000 });
    expect(line.pay).toEqual({ KGS: 40_000 }); // 40 % от 1000 сом = 400 сом
    expect(line.clients).toBe(2);
    expect(line.shifts).toBe(1);
  });

  it("за смену + за клиента + процент вместе", () => {
    const [line] = computePayroll(
      ["a"],
      [rate({ id: "r", effectiveFrom: "2026-11-01", percentBp: 3000, perShift: 50_000, perClient: 10_000 })],
      [stat("a", "2026-11-02", 100_000, 2), stat("a", "2026-11-03", 50_000, 1)],
      "2026-11-01",
      "2026-11-30",
    );
    // % 30 от 1500 = 450; 2 смены × 500 = 1000; 3 клиента × 100 = 300 → 1750 сом
    expect(line.parts).toEqual({ percent: { KGS: 45_000 }, perClient: 30_000, perShift: 100_000, perMonth: 0 });
    expect(line.pay).toEqual({ KGS: 175_000 });
    expect(line.shifts).toBe(2);
  });

  it("смена ставки посреди месяца: старые дни по старой ставке", () => {
    const [line] = computePayroll(
      ["a"],
      [
        rate({ id: "old", effectiveFrom: "2026-11-01", percentBp: 4000 }),
        rate({ id: "new", effectiveFrom: "2026-11-15", percentBp: 3000 }),
      ],
      [stat("a", "2026-11-10", 100_000), stat("a", "2026-11-20", 100_000)],
      "2026-11-01",
      "2026-11-30",
    );
    expect(line.pay).toEqual({ KGS: 70_000 }); // 400 + 300
  });

  it("управляющий: процент от всей точки", () => {
    const [line] = computePayroll(
      ["m"],
      [rate({ id: "r", userId: "m", effectiveFrom: "2026-11-01", percentBp: 1000, percentBase: "ORG" })],
      [stat("a", "2026-11-02", 300_000), stat("b", "2026-11-02", 200_000)],
      "2026-11-01",
      "2026-11-30",
    );
    expect(line.pay).toEqual({ KGS: 50_000 }); // 10 % от 5000
    expect(line.shifts).toBe(0); // сам не работал с клиентами
  });

  it("валюты не смешиваются; фиксированные части — в сомах", () => {
    const [line] = computePayroll(
      ["a"],
      [rate({ id: "r", effectiveFrom: "2026-11-01", percentBp: 5000, perShift: 10_000 })],
      [stat("a", "2026-11-02", 2_000, 1, "USD"), stat("a", "2026-11-02", 100_000, 1)],
      "2026-11-01",
      "2026-11-30",
    );
    expect(line.pay).toEqual({ USD: 1_000, KGS: 60_000 }); // $10 и 500 + 100 сом
  });

  it("оклад копится по дням: полный месяц = оклад, половина — половина", () => {
    const rows = [rate({ id: "r", effectiveFrom: "2026-11-01", perMonth: 3_000_000 })];
    expect(computePayroll(["a"], rows, [], "2026-11-01", "2026-11-30")[0].pay).toEqual({ KGS: 3_000_000 });
    expect(computePayroll(["a"], rows, [], "2026-11-01", "2026-11-15")[0].pay).toEqual({ KGS: 1_500_000 });
  });

  it("без ставки — ничего не начислено, но выручка видна", () => {
    const [line] = computePayroll(["a"], [], [stat("a", "2026-11-02", 100_000)], "2026-11-01", "2026-11-30");
    expect(line.pay).toEqual({});
    expect(line.revenue).toEqual({ KGS: 100_000 });
  });
});

describe("проценты", () => {
  it("ввод", () => {
    expect(parsePercent("30")).toBe(3000);
    expect(parsePercent("30,5")).toBe(3050);
    expect(parsePercent("12.25%")).toBe(1225);
    expect(parsePercent("")).toBe(0);
    expect(parsePercent("101")).toBeNull();
    expect(parsePercent("-5")).toBeNull();
    expect(parsePercent("abc")).toBeNull();
  });
  it("вывод", () => {
    expect(formatPercent(3000)).toBe("30");
    expect(formatPercent(3050)).toBe("30,5");
    expect(formatPercent(1225)).toBe("12,25");
  });
});

describe("computeBalance", () => {
  it("вычитает подтверждённые и ждущие ответа, отклонённые — нет", () => {
    const b = computeBalance({ KGS: 1_000_000, USD: 5_000 }, [
      { amount: 300_000, currency: "KGS", status: "ACCEPTED" },
      { amount: 200_000, currency: "KGS", status: "PENDING" },
      { amount: 400_000, currency: "KGS", status: "REJECTED" },
      { amount: 5_000, currency: "USD", status: "ACCEPTED" },
    ]);
    expect(b.paid).toEqual({ KGS: 300_000, USD: 5_000 });
    expect(b.pending).toEqual({ KGS: 200_000 });
    expect(b.left).toEqual({ KGS: 500_000, USD: 0 });
  });

  it("выплата в валюте без начисления — остаток уходит в минус (переплата видна)", () => {
    expect(computeBalance({}, [{ amount: 100, currency: "EUR", status: "ACCEPTED" }]).left).toEqual({ EUR: -100 });
  });
});

describe("seesBalance", () => {
  it("своё решение важнее общего", () => {
    expect(seesBalance(true, null)).toBe(true);
    expect(seesBalance(false, null)).toBe(false);
    expect(seesBalance(true, false)).toBe(false);
    expect(seesBalance(false, true)).toBe(true);
  });
});

import { overLeft, payoutsInPeriod } from "./payroll";
describe("payoutsInPeriod", () => {
  it("только дни периода, отклонённые не считаются", () => {
    const r = payoutsInPeriod(
      [
        { day: "2026-11-01", amount: 100, currency: "KGS", status: "ACCEPTED" },
        { day: "2026-11-30", amount: 50, currency: "KGS", status: "PENDING" },
        { day: "2026-10-31", amount: 999, currency: "KGS", status: "ACCEPTED" },
        { day: "2026-11-10", amount: 777, currency: "KGS", status: "REJECTED" },
      ],
      "2026-11-01",
      "2026-11-30",
    );
    expect(r).toEqual({ paid: { KGS: 100 }, pending: { KGS: 50 } });
  });
});

describe("overLeft", () => {
  it("на сколько выплата больше остатка", () => {
    expect(overLeft(1000, 500)).toBe(0);
    expect(overLeft(1000, 1000)).toBe(0);
    expect(overLeft(1000, 1500)).toBe(500);
    expect(overLeft(0, 300)).toBe(300);
    expect(overLeft(-200, 300)).toBe(500);
  });
});

import { splitLeft } from "./payroll";
describe("splitLeft", () => {
  it("плюс — должны, минус — переплата по модулю, ноль — никуда", () => {
    expect(splitLeft({ KGS: 1000, USD: -50, EUR: 0 })).toEqual({ owed: { KGS: 1000 }, over: { USD: 50 } });
    expect(splitLeft({ KGS: -131_580_00 })).toEqual({ owed: {}, over: { KGS: 131_580_00 } });
  });
});

describe("defaultRateStart (TZ 12е Ж3)", () => {
  const zero = { percentBp: 0, percentBase: "OWN" as const, perClient: 0, perShift: 0, perMonth: 0 };
  const some = { ...zero, percentBp: 4000 };
  const today = "2026-11-19";

  it("ставки нет — с первого отчёта", () => {
    expect(defaultRateStart(null, "2026-09-03", today)).toEqual({ day: "2026-09-03", fromFirstReport: true });
  });
  it("ставка нулевая — тоже с первого отчёта", () => {
    expect(defaultRateStart(zero, "2026-10-10", today)).toEqual({ day: "2026-10-10", fromFirstReport: true });
  });
  it("была ненулевая — с сегодня", () => {
    expect(defaultRateStart(some, "2026-09-03", today)).toEqual({ day: today, fromFirstReport: false });
  });
  it("отчётов ещё нет или первый — сегодня: с сегодня", () => {
    expect(defaultRateStart(null, null, today)).toEqual({ day: today, fromFirstReport: false });
    expect(defaultRateStart(null, today, today)).toEqual({ day: today, fromFirstReport: false });
  });
});

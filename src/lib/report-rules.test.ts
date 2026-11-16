import { describe, expect, it } from "vitest";
import { changedFields, isLateReport, normalizeDeviceTime, snapshotOf, summarize } from "./report-rules";

const at = (s: string) => new Date(s);

describe("normalizeDeviceTime", () => {
  const server = at("2026-11-16T10:00:00Z");
  it("оставляет прошлое и небольшое расхождение", () => {
    expect(normalizeDeviceTime(at("2026-11-15T10:00:00Z"), server)).toEqual(at("2026-11-15T10:00:00Z"));
    expect(normalizeDeviceTime(at("2026-11-16T10:04:00Z"), server)).toEqual(at("2026-11-16T10:04:00Z"));
  });
  it("будущее больше 5 минут → время сервера", () => {
    expect(normalizeDeviceTime(at("2026-11-17T10:00:00Z"), server)).toEqual(server);
  });
});

describe("isLateReport", () => {
  it("больше 12 часов — поздно", () => {
    expect(isLateReport(at("2026-11-15T20:00:00Z"), at("2026-11-16T08:00:01Z"))).toBe(true);
    expect(isLateReport(at("2026-11-15T20:00:00Z"), at("2026-11-16T07:59:00Z"))).toBe(false);
  });
});

describe("snapshot / changedFields", () => {
  it("находит изменённые поля", () => {
    const base = { amount: 8000, currency: "KGS" as const, paymentTypeCode: "QR", comment: null, masterId: "m1", deletedAt: null };
    const a = snapshotOf(base);
    const b = snapshotOf({ ...base, amount: 80000, deletedAt: new Date() });
    expect(changedFields(a, b)).toEqual(["amount", "deleted"]);
  });
});

describe("summarize", () => {
  it("считает по мастерам, валютам и типам отдельно", () => {
    const { rows, total } = summarize([
      { key: "a", label: "Азамат", amount: 50000, currency: "KGS", paymentTypeCode: "QR" },
      { key: "a", label: "Азамат", amount: 30000, currency: "KGS", paymentTypeCode: "CASH" },
      { key: "e", label: "Эрлан", amount: 2000, currency: "USD", paymentTypeCode: "CASH" },
      { key: "e", label: "Эрлан", amount: 80000, currency: "KGS", paymentTypeCode: "QR" },
    ]);
    expect(rows.map((r) => r.label)).toEqual(["Азамат", "Эрлан"]);
    expect(rows[0]).toMatchObject({ count: 2, currencies: { KGS: { byType: { QR: 50000, CASH: 30000 }, total: 80000 } } });
    expect(rows[1].currencies.USD).toEqual({ byType: { CASH: 2000 }, total: 2000 });
    expect(total.count).toBe(4);
    expect(total.currencies.KGS?.total).toBe(160000);
    expect(total.currencies.USD?.total).toBe(2000);
  });
});

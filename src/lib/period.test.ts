import { describe, expect, it } from "vitest";
import { MAX_PERIOD_DAYS, matchPreset, periodDays, periodFromParams, periodQuery, presetPeriod } from "./period";

const today = "2026-11-16";

describe("periodFromParams", () => {
  it("по умолчанию — сегодня", () => {
    expect(periodFromParams({}, today)).toEqual({ from: today, to: today });
  });
  it("старый ?day=", () => {
    expect(periodFromParams({ day: "2026-11-10" }, today)).toEqual({ from: "2026-11-10", to: "2026-11-10" });
  });
  it("?from=&to= и перепутанные даты", () => {
    expect(periodFromParams({ from: "2026-11-01", to: "2026-11-05" }, today)).toEqual({ from: "2026-11-01", to: "2026-11-05" });
    expect(periodFromParams({ from: "2026-11-05", to: "2026-11-01" }, today)).toEqual({ from: "2026-11-01", to: "2026-11-05" });
  });
  it("будущее обрезается до сегодня", () => {
    expect(periodFromParams({ from: "2026-11-10", to: "2026-12-31" }, today)).toEqual({ from: "2026-11-10", to: today });
    expect(periodFromParams({ day: "2027-01-01" }, today)).toEqual({ from: today, to: today });
  });
  it("мусор в адресе — сегодня", () => {
    expect(periodFromParams({ from: "abc", to: "2026-11-01" }, today)).toEqual({ from: today, to: today });
    expect(periodFromParams({ day: "2026-02-30" }, today)).toEqual({ from: today, to: today });
  });
  it("не длиннее MAX_PERIOD_DAYS", () => {
    const p = periodFromParams({ from: "2020-01-01", to: today }, today);
    expect(periodDays(p)).toBe(MAX_PERIOD_DAYS);
    expect(p.to).toBe(today);
  });
});

describe("пресеты", () => {
  it("последние 7 дней включают сегодня", () => {
    expect(presetPeriod(7, today)).toEqual({ from: "2026-11-10", to: today });
    expect(periodDays(presetPeriod(30, today))).toBe(30);
  });
  it("matchPreset", () => {
    expect(matchPreset(presetPeriod(30, today), today)).toBe(30);
    expect(matchPreset({ from: "2026-11-01", to: today }, today)).toBeNull();
    expect(matchPreset({ from: "2026-11-10", to: "2026-11-15" }, today)).toBeNull();
  });
  it("periodQuery: один день — ?day=", () => {
    expect(periodQuery({ from: today, to: today })).toEqual({ day: today });
    expect(periodQuery({ from: "2026-11-01", to: today })).toEqual({ from: "2026-11-01", to: today });
  });
});

describe("разбивка по месяцам", () => {
  it("длинный период — помесячно, переход на месяц целиком", async () => {
    const { isMonthly, bucketQuery } = await import("./period");
    expect(isMonthly({ from: "2026-09-01", to: today })).toBe(true);
    expect(isMonthly({ from: "2026-10-18", to: today })).toBe(false);
    expect(bucketQuery("2026-02")).toEqual({ from: "2026-02-01", to: "2026-02-28" });
    expect(bucketQuery("2024-02")).toEqual({ from: "2024-02-01", to: "2024-02-29" });
    expect(bucketQuery("2026-11-05")).toEqual({ day: "2026-11-05" });
  });
});

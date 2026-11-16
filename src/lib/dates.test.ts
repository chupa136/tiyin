import { describe, expect, it } from "vitest";
import { addDays, businessDayOf, formatDateTime, isValidDay } from "./dates";

describe("businessDayOf (Бишкек, UTC+6)", () => {
  it("17:59 UTC — ещё тот же день, 18:00 UTC — уже следующий", () => {
    expect(businessDayOf(new Date("2026-11-16T17:59:00Z"))).toBe("2026-11-16");
    expect(businessDayOf(new Date("2026-11-16T18:00:00Z"))).toBe("2026-11-17");
  });

  it("раннее утро по Бишкеку", () => {
    // 01:00 по Бишкеку 17-го = 19:00 UTC 16-го
    expect(businessDayOf(new Date("2026-11-16T19:00:00Z"))).toBe("2026-11-17");
  });
});

describe("isValidDay / addDays", () => {
  it("валидирует даты", () => {
    expect(isValidDay("2026-11-16")).toBe(true);
    expect(isValidDay("2026-02-30")).toBe(false);
    expect(isValidDay("16.11.2026")).toBe(false);
  });

  it("переход через месяц и год", () => {
    expect(addDays("2026-11-30", 1)).toBe("2026-12-01");
    expect(addDays("2027-01-01", -1)).toBe("2026-12-31");
  });
});

describe("formatDateTime", () => {
  it("показывает время по Бишкеку", () => {
    expect(formatDateTime(new Date("2026-11-16T08:32:00Z"))).toBe("16 ноября, 14:32");
  });
});

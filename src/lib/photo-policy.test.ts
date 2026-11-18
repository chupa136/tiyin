import { describe, expect, it } from "vitest";
import { photoAction, photoKeepFrom } from "./photo-policy";

const KB = 1024;
const FROM = "2026-09-01";

describe("photoAction", () => {
  it("свежие фото не трогаем", () => {
    expect(photoAction(0, 280 * KB, "2026-11-18", FROM)).toBe("keep");
    expect(photoAction(2.9, 280 * KB, "2026-11-16", FROM)).toBe("keep");
  });
  it("после 3 дней большое фото пережимаем, уже сжатое — нет (повторный запуск ничего не портит)", () => {
    expect(photoAction(3, 280 * KB, "2026-11-15", FROM)).toBe("compress");
    expect(photoAction(40, 70 * KB, "2026-10-09", FROM)).toBe("keep");
  });
  it("фото за месяцы раньше срока — удаляем, первый день срока — храним", () => {
    expect(photoAction(80, 70 * KB, "2026-08-31", FROM)).toBe("delete");
    expect(photoAction(79, 70 * KB, "2026-09-01", FROM)).toBe("keep");
  });
});

describe("photoKeepFrom: 3 календарных месяца целиком", () => {
  it("текущий и два предыдущих", () => {
    expect(photoKeepFrom("2026-11-18", 3)).toBe("2026-09-01");
    expect(photoKeepFrom("2026-12-31", 3)).toBe("2026-10-01");
  });
  it("через новый год", () => {
    expect(photoKeepFrom("2027-01-05", 3)).toBe("2026-11-01");
    expect(photoKeepFrom("2027-02-01", 3)).toBe("2026-12-01");
  });
  it("1 месяц — только текущий", () => {
    expect(photoKeepFrom("2026-11-18", 1)).toBe("2026-11-01");
  });
});

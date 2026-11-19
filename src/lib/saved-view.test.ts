import { describe, expect, it } from "vitest";
import { applySaved, viewValue } from "./saved-view";

describe("applySaved (TZ 12е Ж9: экран помнит точку и период)", () => {
  const today = "2026-11-19";

  it("параметры в адресе важнее сохранённого", () => {
    const saved = viewValue({ org: "a", from: "2026-10-01", to: "2026-10-31" }, today);
    expect(applySaved({ org: "b" }, saved, today)).toEqual({ org: "b" });
  });

  it("без параметров — сохранённые точка и период", () => {
    const saved = viewValue({ org: "a", from: "2026-10-01", to: "2026-10-31" }, today);
    expect(applySaved({}, saved, today)).toEqual({ org: "a", from: "2026-10-01", to: "2026-10-31" });
  });

  it("с нового месяца даты забываются, точка и «Всё время» — нет", () => {
    const saved = viewValue({ org: "a", from: "2026-10-01", to: "2026-10-31" }, today);
    expect(applySaved({}, saved, "2026-12-01")).toEqual({ org: "a" });
    expect(applySaved({}, viewValue({ all: "1" }, today), "2027-03-05")).toEqual({ all: "1" });
  });

  it("закодированное значение cookie и мусор", () => {
    const saved = encodeURIComponent(viewValue({ day: "2026-11-02" }, today));
    expect(applySaved({}, saved, today)).toEqual({ day: "2026-11-02" });
    expect(applySaved({}, "%E0%A4%A", today)).toEqual({});
    expect(applySaved({}, undefined, today)).toEqual({});
    // Лишнее (limit, свои ключи) не подхватывается, слишком длинное — тоже
    expect(applySaved({}, `limit=500&evil=1&org=${"x".repeat(100)}&ym=2026-11`, today)).toEqual({});
  });

  it("limit в адресе не мешает подставить сохранённый период", () => {
    const saved = viewValue({ all: "1" }, today);
    expect(applySaved({ limit: "200" }, saved, today)).toEqual({ limit: "200", all: "1" });
  });
});

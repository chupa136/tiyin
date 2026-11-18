import { describe, expect, it } from "vitest";
import { needsOrgPick, orgPickDay } from "./org-pick";

// Бишкек = UTC+6: 6:00 по Бишкеку = 00:00 UTC
const at = (iso: string) => new Date(iso);

describe("orgPickDay", () => {
  it("до 6:00 по Бишкеку — ещё вчерашний день", () => {
    expect(orgPickDay(at("2026-11-18T23:59:00Z"))).toBe("2026-11-18"); // 05:59 19-го
  });
  it("с 6:00 — новый день", () => {
    expect(orgPickDay(at("2026-11-19T00:00:00Z"))).toBe("2026-11-19"); // 06:00 19-го
  });
  it("поздний вечер — тот же день", () => {
    expect(orgPickDay(at("2026-11-19T17:30:00Z"))).toBe("2026-11-19"); // 23:30 19-го
  });
});

describe("needsOrgPick", () => {
  const morning = at("2026-11-19T03:00:00Z"); // 9:00 по Бишкеку
  it("одна точка — не спрашиваем", () => {
    expect(needsOrgPick(["MASTER"], null, morning)).toBe(false);
  });
  it("владелец всех своих точек — не спрашиваем", () => {
    expect(needsOrgPick(["OWNER", "OWNER"], null, morning)).toBe(false);
  });
  it("мастер в двух точках, сегодня не выбирал — спрашиваем", () => {
    expect(needsOrgPick(["MASTER", "MASTER"], "2026-11-18", morning)).toBe(true);
    expect(needsOrgPick(["MASTER", "MANAGER"], null, morning)).toBe(true);
  });
  it("владелец в одной, мастер в другой — спрашиваем", () => {
    expect(needsOrgPick(["OWNER", "MASTER"], null, morning)).toBe(true);
  });
  it("уже выбрал сегодня — не спрашиваем", () => {
    expect(needsOrgPick(["MASTER", "MASTER"], "2026-11-19", morning)).toBe(false);
  });
  it("выбрал вчера в 23:00, сейчас 5:00 — ещё не спрашиваем", () => {
    expect(needsOrgPick(["MASTER", "MASTER"], "2026-11-18", at("2026-11-18T23:00:00Z"))).toBe(false);
  });
});

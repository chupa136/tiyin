import { describe, expect, it } from "vitest";
import { extendSubscription, subscriptionStatus } from "./subscription";

describe("subscriptionStatus", () => {
  it("не ведётся", () => {
    expect(subscriptionStatus(null, "2026-11-17")).toEqual({ kind: "none" });
  });
  it("оплачено с запасом / скоро конец / последний день", () => {
    expect(subscriptionStatus("2026-12-16", "2026-11-17")).toMatchObject({ kind: "ok", daysLeft: 30 });
    expect(subscriptionStatus("2026-11-23", "2026-11-17")).toMatchObject({ kind: "soon", daysLeft: 7 });
    expect(subscriptionStatus("2026-11-17", "2026-11-17")).toMatchObject({ kind: "soon", daysLeft: 1 });
  });
  it("просрочено", () => {
    expect(subscriptionStatus("2026-11-16", "2026-11-17")).toMatchObject({ kind: "expired", daysOverdue: 1 });
    expect(subscriptionStatus("2026-11-10", "2026-11-17")).toMatchObject({ kind: "expired", daysOverdue: 7 });
  });
});

describe("extendSubscription", () => {
  it("первая оплата — с сегодняшнего дня", () => {
    expect(extendSubscription(null, "2026-11-17", { months: 1 })).toBe("2026-12-16");
    expect(extendSubscription(null, "2026-11-17", { months: 12 })).toBe("2027-11-16");
    expect(extendSubscription(null, "2026-11-17", { days: 14 })).toBe("2026-11-30");
  });
  it("ещё оплачено — продлеваем от конца срока, дни не теряются", () => {
    expect(extendSubscription("2026-12-16", "2026-11-17", { months: 1 })).toBe("2027-01-16");
  });
  it("просрочено — новый срок с сегодняшнего дня", () => {
    expect(extendSubscription("2026-10-01", "2026-11-17", { months: 1 })).toBe("2026-12-16");
  });
  it("конец месяца", () => {
    expect(extendSubscription(null, "2027-01-31", { months: 1 })).toBe("2027-02-27");
  });
});

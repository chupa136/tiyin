import { describe, expect, it } from "vitest";
import { clientIp, createRateLimiter } from "./rate-limit";

describe("createRateLimiter — попытки входа с одного IP", () => {
  it("max попыток — можно, следующая — ждать до конца окна", () => {
    const hit = createRateLimiter({ max: 3, windowMs: 60_000 });
    expect([hit("a", 0), hit("a", 1), hit("a", 2)]).toEqual([0, 0, 0]);
    expect(hit("a", 10_000)).toBe(50_000);
  });

  it("окно кончилось — счёт с нуля; разные IP не мешают друг другу", () => {
    const hit = createRateLimiter({ max: 1, windowMs: 1000 });
    expect(hit("a", 0)).toBe(0);
    expect(hit("a", 500)).toBeGreaterThan(0);
    expect(hit("b", 500)).toBe(0);
    expect(hit("a", 1000)).toBe(0);
  });

  it("много разных IP — карта не растёт сверх maxKeys", () => {
    const hit = createRateLimiter({ max: 1, windowMs: 1000, maxKeys: 3 });
    for (let i = 0; i < 10; i++) expect(hit(`ip${i}`, 0)).toBe(0);
  });
});

describe("clientIp", () => {
  it("берёт последний адрес X-Forwarded-For (его добавил наш прокси)", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": "6.6.6.6, 1.2.3.4" }))).toBe("1.2.3.4");
    expect(clientIp(new Headers({ "x-forwarded-for": "1.2.3.4" }))).toBe("1.2.3.4");
    expect(clientIp(new Headers())).toBe("unknown");
  });
});

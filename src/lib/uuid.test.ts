import { afterEach, describe, expect, it } from "vitest";
import { z } from "zod";
import { uuid } from "./uuid";

const original = crypto.randomUUID;

describe("uuid", () => {
  afterEach(() => {
    Object.defineProperty(crypto, "randomUUID", { value: original, configurable: true, writable: true });
  });

  it("валидный UUID, который примет сервер (z.uuid)", () => {
    expect(z.uuid().safeParse(uuid()).success).toBe(true);
  });

  it("без crypto.randomUUID (http с телефона) — запасной путь тоже валиден и уникален", () => {
    Object.defineProperty(crypto, "randomUUID", { value: undefined, configurable: true, writable: true });
    const ids = Array.from({ length: 1000 }, uuid);
    expect(new Set(ids).size).toBe(1000);
    for (const id of ids.slice(0, 50)) expect(z.uuid().safeParse(id).success).toBe(true);
  });
});

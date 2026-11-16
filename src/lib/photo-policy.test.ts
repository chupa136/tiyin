import { describe, expect, it } from "vitest";
import { photoAction } from "./photo-policy";

const KB = 1024;

describe("photoAction", () => {
  it("свежие фото не трогаем", () => {
    expect(photoAction(0, 280 * KB, 90)).toBe("keep");
    expect(photoAction(2.9, 280 * KB, 90)).toBe("keep");
  });
  it("после 3 дней большое фото пережимаем, уже сжатое — нет (повторный запуск ничего не портит)", () => {
    expect(photoAction(3, 280 * KB, 90)).toBe("compress");
    expect(photoAction(40, 70 * KB, 90)).toBe("keep");
  });
  it("после срока хранения точки — удаляем", () => {
    expect(photoAction(90, 70 * KB, 90)).toBe("delete");
    expect(photoAction(31, 70 * KB, 30)).toBe("delete");
  });
});

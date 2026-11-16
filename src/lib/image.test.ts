import { describe, expect, it } from "vitest";
import { fitSize } from "./image";

describe("fitSize", () => {
  it("уменьшает по длинной стороне до 1280", () => {
    expect(fitSize(4032, 3024)).toEqual({ width: 1280, height: 960 });
    expect(fitSize(3024, 4032)).toEqual({ width: 960, height: 1280 });
  });
  it("маленькие не увеличивает", () => {
    expect(fitSize(800, 600)).toEqual({ width: 800, height: 600 });
  });
});

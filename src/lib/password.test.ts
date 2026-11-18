import { describe, expect, it } from "vitest";
import { chosenPassword } from "./password";

describe("chosenPassword — временный пароль от старшего", () => {
  it("пусто — придумываем сами (8 символов)", () => {
    expect(chosenPassword("")).toHaveLength(8);
    expect(chosenPassword("   ")).toHaveLength(8);
    expect(chosenPassword(null)).toHaveLength(8);
  });
  it("вписанный — как есть, без пробелов по краям", () => {
    expect(chosenPassword(" azamat1 ")).toBe("azamat1");
  });
  it("короче 6 или длиннее 100 — нельзя", () => {
    expect(chosenPassword("12345")).toBeNull();
    expect(chosenPassword("x".repeat(101))).toBeNull();
  });
});

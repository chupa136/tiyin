import { describe, expect, it } from "vitest";
import { en } from "@/i18n/en";
import { ky } from "@/i18n/ky";
import { ru } from "@/i18n/ru";
import { normalizeTitle, roleLabel } from "./job-title";

describe("normalizeTitle", () => {
  it("пусто — null", () => {
    expect(normalizeTitle("")).toBeNull();
    expect(normalizeTitle("   ")).toBeNull();
    expect(normalizeTitle(undefined)).toBeNull();
  });
  it("подсказка на любом языке → ключ", () => {
    expect(normalizeTitle("Барбер")).toBe("barber");
    expect(normalizeTitle("мастер маникюра")).toBe("nails");
    expect(normalizeTitle("Nail artist")).toBe("nails");
    expect(normalizeTitle("barber")).toBe("barber");
  });
  it("своё слово — как написано, лишние пробелы убраны, длина ограничена", () => {
    expect(normalizeTitle("  Массажист  ")).toBe("Массажист");
    expect(normalizeTitle("Старший   мастер")).toBe("Старший мастер");
    expect(normalizeTitle("а".repeat(60))).toHaveLength(40);
  });
});

describe("roleLabel", () => {
  it("без должности — роль, с ключом — перевод, своё — как есть", () => {
    expect(roleLabel(ru, "MASTER", null)).toBe("Мастер");
    expect(roleLabel(ru, "MASTER", "nails")).toBe("Мастер маникюра");
    expect(roleLabel(ky, "MASTER", "nails")).toBe("Маникюр чебери");
    expect(roleLabel(en, "MANAGER", "Массажист")).toBe("Массажист");
  });
});

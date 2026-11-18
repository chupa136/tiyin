import { describe, expect, it } from "vitest";
import { amountToInput, formatMoney, parseAmount, sortCurrencies } from "./money";

const NBSP = " ";

describe("parseAmount", () => {
  it("парсит целые и дробные суммы", () => {
    expect(parseAmount("1500")).toBe(150000);
    expect(parseAmount("1 500")).toBe(150000);
    expect(parseAmount("1500.5")).toBe(150050);
    expect(parseAmount("1500,50")).toBe(150050);
    expect(parseAmount("0.01")).toBe(1);
  });

  it("отклоняет мусор, ноль, минус и лишние знаки", () => {
    for (const bad of ["", "abc", "0", "0.00", "-5", "1.234", "1e5", "1..2", "10000001"]) {
      expect(parseAmount(bad), bad).toBeNull();
    }
  });
});

describe("formatMoney", () => {
  it("сомы", () => {
    expect(formatMoney(150000, "KGS")).toBe(`1${NBSP}500${NBSP}сом`);
    expect(formatMoney(150050, "KGS")).toBe(`1${NBSP}500,50${NBSP}сом`);
    expect(formatMoney(0, "KGS")).toBe(`0${NBSP}сом`);
  });

  it("доллары", () => {
    expect(formatMoney(2000, "USD")).toBe("$20");
    expect(formatMoney(2050, "USD")).toBe("$20,50");
  });
});

describe("другие валюты", () => {
  it("известные — со своим знаком, неизвестные — с кодом", () => {
    expect(formatMoney(100000, "KZT")).toBe(`1${NBSP}000${NBSP}₸`);
    expect(formatMoney(1500, "EUR")).toBe("€15");
    expect(formatMoney(100000, "GEL")).toBe(`1${NBSP}000${NBSP}GEL`);
  });

  it("порядок: сом, доллар, остальные по алфавиту", () => {
    expect(sortCurrencies(["RUB", "USD", "EUR", "KGS"])).toEqual(["KGS", "USD", "EUR", "RUB"]);
  });
});

describe("amountToInput", () => {
  it("обратно в поле ввода", () => {
    expect(amountToInput(150000)).toBe("1500");
    expect(amountToInput(150005)).toBe("1500.05");
  });
});

import { parseAmountOrZero } from "./money";
describe("parseAmountOrZero", () => {
  it("ноль допустим, мусор и отрицательное — нет", () => {
    expect(parseAmountOrZero("0")).toBe(0);
    expect(parseAmountOrZero("0,00")).toBe(0);
    expect(parseAmountOrZero("1 200")).toBe(120000);
    expect(parseAmountOrZero("")).toBeNull();
    expect(parseAmountOrZero("-5")).toBeNull();
    expect(parseAmountOrZero("abc")).toBeNull();
  });
});

describe("formatMoney по языку", () => {
  it("в английском сом латиницей, остальное как было", () => {
    expect(formatMoney(150000, "KGS", "en")).toBe("1 500 som");
    expect(formatMoney(150000, "KGS", "ky")).toBe("1 500 сом");
    expect(formatMoney(2050, "USD", "en")).toBe("$20,50");
  });
});

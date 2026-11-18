// Деньги храним целыми числами в минимальных единицах (тыйын, цент). См. TZ 5, 10.2.
// Все валюты считаем с 2 знаками после запятой.
import { DEFAULT_CURRENCY, MAX_AMOUNT_MINOR, type CurrencyCode } from "@/config/app";
import type { Lang } from "@/i18n/langs";

const NBSP = " ";

/**
 * «1 500», «1500.5», «1 500,50» → 150050. Невалидное, ноль и отрицательное → null.
 */
export function parseAmount(input: string): number | null {
  const s = input.replace(/[\s ]/g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const [whole, frac = ""] = s.split(".");
  const minor = Number(whole) * 100 + Number(frac.padEnd(2, "0"));
  if (!Number.isSafeInteger(minor) || minor <= 0 || minor > MAX_AMOUNT_MINOR) return null;
  return minor;
}

function groupThousands(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
}

/** Число без валюты: 150050 → «1 500,50», 150000 → «1 500». */
export function formatAmount(minor: number): string {
  const sign = minor < 0 ? "-" : "";
  const abs = Math.abs(minor);
  const whole = groupThousands(Math.floor(abs / 100));
  const frac = abs % 100;
  return sign + (frac ? `${whole},${String(frac).padStart(2, "0")}` : whole);
}

/** Знак перед числом ($20) или после (1 500 сом). Неизвестная валюта — код после числа. */
const SYMBOLS: Record<string, { symbol: string; before?: boolean }> = {
  KGS: { symbol: "сом" },
  USD: { symbol: "$", before: true },
  EUR: { symbol: "€", before: true },
  RUB: { symbol: "₽" },
  KZT: { symbol: "₸" },
  CNY: { symbol: "¥", before: true },
  UZS: { symbol: "сум" },
  TRY: { symbol: "₺" },
};

/** В английском — латиницей (решение пользователя 2026-11-18). Остальные знаки общие. */
const SYMBOLS_EN: Record<string, { symbol: string; before?: boolean }> = { KGS: { symbol: "som" }, UZS: { symbol: "sum" } };

/** 150000 KGS → «1 500 сом» (en: «1 500 som»), 2050 USD → «$20,50», 100000 GEL → «1 000 GEL». */
export function formatMoney(minor: number, currency: CurrencyCode, lang: Lang = "ru"): string {
  const s = (lang === "en" ? SYMBOLS_EN[currency] : undefined) ?? SYMBOLS[currency] ?? { symbol: currency };
  if (s.before) {
    const sign = minor < 0 ? "-" : "";
    return `${sign}${s.symbol}${formatAmount(Math.abs(minor))}`;
  }
  return `${formatAmount(minor)}${NBSP}${s.symbol}`;
}

/** Порядок валют в итогах: сом, доллар, потом остальные по алфавиту. */
export function sortCurrencies(codes: CurrencyCode[]): CurrencyCode[] {
  const rank = (c: string) => (c === DEFAULT_CURRENCY ? 0 : c === "USD" ? 1 : 2);
  return [...codes].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
}

/** Для поля ввода при редактировании: 150050 → «1500.50», 150000 → «1500». */
export function amountToInput(minor: number): string {
  const frac = minor % 100;
  return frac ? `${Math.floor(minor / 100)}.${String(frac).padStart(2, "0")}` : String(minor / 100);
}

/** Как parseAmount, но ноль допустим (сверка наличных: в кассе может быть 0). Пусто/мусор → null. */
export function parseAmountOrZero(input: string): number | null {
  if (/^[\s ]*0+([.,]0{1,2})?[\s ]*$/.test(input)) return 0;
  return parseAmount(input);
}

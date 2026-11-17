// CSV для Excel (TZ 9, У3). Русский Excel ждёт «;» между колонками и «,» в дробях, а UTF-8 — только с BOM.

const BOM = "﻿";

/** Ячейка: кавычки по правилам CSV + защита от формул (=, +, -, @ в начале исполнялись бы в Excel). */
export function csvCell(value: string | number | null | undefined): string {
  let s = value === null || value === undefined ? "" : String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[";\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** 150050 → «1500,50», 150000 → «1500» (без пробелов — чтобы Excel считал числом). */
export function csvAmount(minor: number): string {
  const frac = minor % 100;
  const whole = Math.floor(minor / 100);
  return frac ? `${whole},${String(frac).padStart(2, "0")}` : String(whole);
}

export function buildCsv(header: string[], rows: (string | number | null | undefined)[][]): string {
  return BOM + [header, ...rows].map((r) => r.map(csvCell).join(";")).join("\r\n") + "\r\n";
}

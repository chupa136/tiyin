import { describe, expect, it } from "vitest";
import { buildCsv, csvAmount, csvCell } from "./csv";

describe("csv", () => {
  it("кавычки и разделители", () => {
    expect(csvCell('а;б')).toBe('"а;б"');
    expect(csvCell('он сказал "да"')).toBe('"он сказал ""да"""');
    expect(csvCell("строка\nвторая")).toBe('"строка\nвторая"');
    expect(csvCell(null)).toBe("");
    expect(csvCell(500)).toBe("500");
  });
  it("формулы не исполняются", () => {
    expect(csvCell("=1+1")).toBe("'=1+1");
    expect(csvCell("@SUM(A1)")).toBe("'@SUM(A1)");
    expect(csvCell("-5")).toBe("'-5");
  });
  it("сумма с запятой", () => {
    expect(csvAmount(150050)).toBe("1500,50");
    expect(csvAmount(150000)).toBe("1500");
    expect(csvAmount(5)).toBe("0,05");
  });
  it("файл с BOM и CRLF", () => {
    expect(buildCsv(["a", "b"], [[1, "x"]])).toBe("﻿a;b\r\n1;x\r\n");
  });
});

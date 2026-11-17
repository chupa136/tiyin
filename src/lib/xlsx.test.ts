import { inflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { buildXlsx, colName, crc32, excelDate, xmlEscape } from "./xlsx";

/** Достаёт файлы из нашего zip (без центрального каталога — только локальные заголовки). */
function unzip(buf: Buffer): Map<string, string> {
  const files = new Map<string, string>();
  let p = 0;
  while (buf.readUInt32LE(p) === 0x04034b50) {
    const crc = buf.readUInt32LE(p + 14);
    const packed = buf.readUInt32LE(p + 18);
    const nameLen = buf.readUInt16LE(p + 26);
    const name = buf.subarray(p + 30, p + 30 + nameLen).toString("utf8");
    const data = inflateRawSync(buf.subarray(p + 30 + nameLen, p + 30 + nameLen + packed));
    expect(crc32(data)).toBe(crc);
    files.set(name, data.toString("utf8"));
    p += 30 + nameLen + packed;
  }
  return files;
}

describe("xlsx", () => {
  it("crc32 — контрольное значение", () => {
    expect(crc32(Buffer.from("123456789"))).toBe(0xcbf43926);
  });

  it("имена колонок", () => {
    expect(colName(0)).toBe("A");
    expect(colName(25)).toBe("Z");
    expect(colName(26)).toBe("AA");
  });

  it("даты Excel", () => {
    expect(excelDate("1900-03-01")).toBe(61);
    expect(excelDate("2026-11-17")).toBe(46343);
  });

  it("экранирование XML и мусорные символы", () => {
    expect(xmlEscape('<a & "b">')).toBe("&lt;a &amp; &quot;b&quot;&gt;");
    expect(xmlEscape("a\u0001b")).toBe("ab");
    expect(xmlEscape("😀💈")).toBe("😀💈");
  });

  it("файл: все части на месте, значения и итоги внутри", () => {
    const buf = buildXlsx({
      name: "Центр",
      columns: [
        { header: "Дата", width: 11 },
        { header: "Сумма", width: 12 },
        { header: "Комментарий", width: 30 },
      ],
      rows: [[{ date: "2026-11-17" }, { money: 150050 }, "Стрижка <борода> 😀"]],
      footer: [[{ bold: "Итого" }, { money: 150050 }]],
    });
    const files = unzip(buf);
    expect([...files.keys()]).toEqual([
      "[Content_Types].xml",
      "_rels/.rels",
      "xl/workbook.xml",
      "xl/_rels/workbook.xml.rels",
      "xl/styles.xml",
      "xl/worksheets/sheet1.xml",
    ]);
    const sheet = files.get("xl/worksheets/sheet1.xml")!;
    expect(sheet).toContain('<c r="A2" s="3"><v>46343</v></c>');
    expect(sheet).toContain('<c r="B2" s="2"><v>1500.5</v></c>');
    expect(sheet).toContain("Стрижка &lt;борода&gt; 😀");
    expect(sheet).toContain('state="frozen"');
    expect(sheet).toContain('<autoFilter ref="A1:C2"/>');
    expect(sheet).toContain('<c r="B4" s="5"><v>1500.5</v></c>'); // итоги после пустой строки
    expect(files.get("xl/workbook.xml")).toContain('name="Центр"');
  });
});

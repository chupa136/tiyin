// Минимальный .xlsx без библиотек (TZ 9, У3): одна таблица, ширины колонок, закреплённая шапка,
// фильтр, суммы — числами, даты — датами. Файл .xlsx — это zip с несколькими XML внутри.
import { deflateRawSync } from "node:zlib";

export type XlsxCell =
  | string
  | number
  | null
  | undefined
  | { date: string } // YYYY-MM-DD → настоящая дата Excel
  | { money: number } // минимальные единицы → число с 2 знаками
  | { bold: string }; // жирный текст (строка итогов)

export type XlsxSheet = {
  name: string;
  columns: { header: string; width: number }[];
  rows: XlsxCell[][];
  /** Строки под таблицей (итоги) — жирным, вне фильтра. */
  footer?: XlsxCell[][];
};

// --- XML ---

// Символы, недопустимые в XML 1.0 (кроме таба и переводов строк), — выкидываем
const INVALID_XML = /[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g;

export function xmlEscape(s: string): string {
  return s
    .replace(INVALID_XML, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** 0 → A, 25 → Z, 26 → AA. */
export function colName(i: number): string {
  let s = "";
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

/** Дни с 1899-12-30 — так Excel хранит даты. */
export function excelDate(day: string): number {
  return Math.round((Date.parse(`${day}T00:00:00Z`) - Date.UTC(1899, 11, 30)) / 86_400_000);
}

const str = (ref: string, text: string, style: number) =>
  `<c r="${ref}" t="inlineStr"${style ? ` s="${style}"` : ""}><is><t xml:space="preserve">${xmlEscape(text)}</t></is></c>`;

// Стили (индексы cellXfs в STYLES): 0 обычный, 1 шапка, 2 деньги, 3 дата, 4 жирный, 5 жирные деньги
function cellXml(ref: string, v: XlsxCell, bold = false): string {
  if (v === null || v === undefined || v === "") return "";
  if (typeof v === "number") return `<c r="${ref}"${bold ? ' s="4"' : ""}><v>${v}</v></c>`;
  if (typeof v === "string") return str(ref, v, bold ? 4 : 0);
  if ("date" in v) return `<c r="${ref}" s="3"><v>${excelDate(v.date)}</v></c>`;
  if ("money" in v) return `<c r="${ref}" s="${bold ? 5 : 2}"><v>${v.money / 100}</v></c>`;
  return str(ref, v.bold, 4);
}

function rowXml(r: number, cells: XlsxCell[], bold = false): string {
  return `<row r="${r}">${cells.map((v, c) => cellXml(`${colName(c)}${r}`, v, bold)).join("")}</row>`;
}

function sheetXml(sheet: XlsxSheet): string {
  const cols = sheet.columns.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.width}" customWidth="1"/>`).join("");
  const header = `<row r="1">${sheet.columns.map((c, i) => str(`${colName(i)}1`, c.header, 1)).join("")}</row>`;
  const body = sheet.rows.map((cells, i) => rowXml(i + 2, cells)).join("");
  const footStart = sheet.rows.length + 3; // пустая строка между таблицей и итогами
  const foot = (sheet.footer ?? []).map((cells, i) => rowXml(footStart + i, cells, true)).join("");
  const lastCol = colName(sheet.columns.length - 1);
  const filter = sheet.rows.length > 0 ? `<autoFilter ref="A1:${lastCol}${sheet.rows.length + 1}"/>` : "";
  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` +
    `<cols>${cols}</cols><sheetData>${header}${body}${foot}</sheetData>${filter}</worksheet>`
  );
}

const STYLES =
  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
  `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
  `<numFmts count="2"><numFmt numFmtId="164" formatCode="#,##0.00"/><numFmt numFmtId="165" formatCode="dd.mm.yyyy"/></numFmts>` +
  `<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>` +
  `<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>` +
  `<fill><patternFill patternType="solid"><fgColor rgb="FFCCFBF1"/></patternFill></fill></fills>` +
  `<borders count="1"><border/></borders>` +
  `<cellStyleXfs count="1"><xf/></cellStyleXfs>` +
  `<cellXfs count="6"><xf/>` +
  `<xf fontId="1" fillId="2" applyFont="1" applyFill="1"/>` +
  `<xf numFmtId="164" applyNumberFormat="1"/>` +
  `<xf numFmtId="165" applyNumberFormat="1"/>` +
  `<xf fontId="1" applyFont="1"/>` +
  `<xf numFmtId="164" fontId="1" applyNumberFormat="1" applyFont="1"/></cellXfs>` +
  `</styleSheet>`;

const XML_HEAD = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`;
const REL_NS = "http://schemas.openxmlformats.org/package/2006/relationships";
const DOC_REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const SHEET_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml";

function workbookFiles(sheet: XlsxSheet): [string, string][] {
  const sheetName = xmlEscape(sheet.name.replace(/[\\/?*[\]:]/g, " ").slice(0, 31));
  return [
    [
      "[Content_Types].xml",
      `${XML_HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
        `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
        `<Default Extension="xml" ContentType="application/xml"/>` +
        `<Override PartName="/xl/workbook.xml" ContentType="${SHEET_TYPE}.sheet.main+xml"/>` +
        `<Override PartName="/xl/worksheets/sheet1.xml" ContentType="${SHEET_TYPE}.worksheet+xml"/>` +
        `<Override PartName="/xl/styles.xml" ContentType="${SHEET_TYPE}.styles+xml"/></Types>`,
    ],
    [
      "_rels/.rels",
      `${XML_HEAD}<Relationships xmlns="${REL_NS}">` +
        `<Relationship Id="rId1" Type="${DOC_REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    ],
    [
      "xl/workbook.xml",
      `${XML_HEAD}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${DOC_REL}">` +
        `<sheets><sheet name="${sheetName}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    ],
    [
      "xl/_rels/workbook.xml.rels",
      `${XML_HEAD}<Relationships xmlns="${REL_NS}">` +
        `<Relationship Id="rId1" Type="${DOC_REL}/worksheet" Target="worksheets/sheet1.xml"/>` +
        `<Relationship Id="rId2" Type="${DOC_REL}/styles" Target="styles.xml"/></Relationships>`,
    ],
    ["xl/styles.xml", STYLES],
    ["xl/worksheets/sheet1.xml", sheetXml(sheet)],
  ];
}

// --- ZIP (deflate; без шифрования и zip64 — файлы небольшие) ---

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function zip(files: [string, string][]): Buffer {
  const parts: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;
  for (const [name, text] of files) {
    const nameBuf = Buffer.from(name, "utf8");
    const data = Buffer.from(text, "utf8");
    const packed = deflateRawSync(data);
    const crc = crc32(data);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); // сигнатура локального заголовка
    local.writeUInt16LE(20, 4); // нужная версия
    local.writeUInt16LE(0x0800, 6); // имена в UTF-8
    local.writeUInt16LE(8, 8); // deflate
    local.writeUInt32LE(0x00210000, 10); // время 00:00, дата 1980-01-01
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(packed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    parts.push(local, nameBuf, packed);

    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0); // сигнатура центрального каталога
    entry.writeUInt16LE(20, 4);
    entry.writeUInt16LE(20, 6);
    entry.writeUInt16LE(0x0800, 8);
    entry.writeUInt16LE(8, 10);
    entry.writeUInt32LE(0x00210000, 12);
    entry.writeUInt32LE(crc, 16);
    entry.writeUInt32LE(packed.length, 20);
    entry.writeUInt32LE(data.length, 24);
    entry.writeUInt16LE(nameBuf.length, 28);
    entry.writeUInt32LE(offset, 42);
    central.push(entry, nameBuf);

    offset += local.length + nameBuf.length + packed.length;
  }
  const centralBuf = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); // конец центрального каталога
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralBuf.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, centralBuf, end]);
}

export function buildXlsx(sheet: XlsxSheet): Buffer {
  return zip(workbookFiles(sheet));
}

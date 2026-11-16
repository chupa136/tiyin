import "server-only";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

// Фото чеков — на диске сервера, ВНЕ public/ (TZ 5). Отдаются только через /api/photos/[reportId].
const PHOTO_ROOT = path.join(process.cwd(), "storage", "photos");

/** storage/photos/{orgId}/{yyyy-mm}/{reportId}.jpg — относительный путь для БД. */
export function photoRelPath(organizationId: string, businessDate: Date, reportId: string): string {
  const month = businessDate.toISOString().slice(0, 7);
  return `${organizationId}/${month}/${reportId}.jpg`;
}

function absolute(rel: string): string {
  const abs = path.resolve(PHOTO_ROOT, rel);
  // Путь собирается из id в БД, но всё равно не выпускаем за пределы папки.
  if (!abs.startsWith(PHOTO_ROOT + path.sep)) throw new Error("bad photo path");
  return abs;
}

/** JPEG начинается с байтов FF D8 FF. Принимаем только его — сжатие на телефоне всегда даёт JPEG. */
export function isJpeg(bytes: Uint8Array): boolean {
  return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

export async function savePhoto(rel: string, bytes: Uint8Array): Promise<void> {
  const abs = absolute(rel);
  await mkdir(path.dirname(abs), { recursive: true });
  await writeFile(abs, bytes);
}

export async function readPhoto(rel: string): Promise<Buffer | null> {
  try {
    return await readFile(absolute(rel));
  } catch {
    return null;
  }
}

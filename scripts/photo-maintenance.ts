// Обслуживание фото чеков. Запускать раз в сутки (на сервере — по расписанию).
//   npm run photos:maintain            — только показать, что будет сделано
//   npm run photos:maintain -- --apply — сделать
// Правило — src/lib/photo-policy.ts: ≥3 дней — пережать до 800px/q45 (~50–80 КБ),
// отчёт раньше 1-го числа (photoRetentionMonths − 1) месяцев назад — удалить файл и отметить photoDeletedAt.
// Срок — календарные месяцы целиком (TZ 12д Д5): при 3 месяцах 18 ноября хранятся сентябрь, октябрь, ноябрь.
import { rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import sharp from "sharp";
import { PHOTO_ARCHIVE_MAX_SIDE, PHOTO_ARCHIVE_QUALITY } from "../src/config/app";
import { dbDateToDay, todayInBishkek } from "../src/lib/dates";
import { photoAction, photoKeepFrom } from "../src/lib/photo-policy";

const apply = process.argv.includes("--apply");
const ROOT = path.join(process.cwd(), "storage", "photos");
const DAY = 86_400_000;
const db = new PrismaClient();

function absolute(rel: string): string {
  const abs = path.resolve(ROOT, rel);
  if (!abs.startsWith(ROOT + path.sep)) throw new Error(`bad photo path: ${rel}`);
  return abs;
}

async function main() {
  const now = Date.now();
  const today = todayInBishkek();
  const photos = await db.report.findMany({
    where: { photoPath: { not: null }, photoDeletedAt: null, photoUploadedAt: { not: null } },
    select: {
      id: true,
      photoPath: true,
      photoUploadedAt: true,
      businessDate: true,
      organization: { select: { photoRetentionMonths: true } },
    },
  });

  const stats = { keep: 0, compress: 0, delete: 0, missing: 0, savedBytes: 0 };
  for (const p of photos) {
    const file = absolute(p.photoPath!);
    const size = await stat(file).then((s) => s.size).catch(() => -1);
    const ageDays = (now - p.photoUploadedAt!.getTime()) / DAY;
    const keepFrom = photoKeepFrom(today, p.organization.photoRetentionMonths);
    const action = photoAction(ageDays, Math.max(size, 0), dbDateToDay(p.businessDate), keepFrom);

    if (size < 0 && action !== "delete") {
      stats.missing++;
      continue;
    }
    stats[action]++;
    if (!apply || action === "keep") continue;

    if (action === "compress") {
      const out = await sharp(file)
        .rotate()
        .resize({ width: PHOTO_ARCHIVE_MAX_SIDE, height: PHOTO_ARCHIVE_MAX_SIDE, fit: "inside", withoutEnlargement: true })
        .jpeg({ quality: PHOTO_ARCHIVE_QUALITY, mozjpeg: true })
        .toBuffer();
      if (out.length < size) {
        // Через временный файл: если процесс оборвётся, исходное фото не испортится
        await writeFile(`${file}.tmp`, out);
        await rename(`${file}.tmp`, file);
        stats.savedBytes += size - out.length;
      }
    } else {
      await rm(file, { force: true });
      await db.report.update({ where: { id: p.id }, data: { photoDeletedAt: new Date() } });
    }
  }

  const mb = (b: number) => (b / 1024 / 1024).toFixed(1);
  console.log(
    `${apply ? "Сделано" : "Пробный запуск (ничего не менялось, добавьте --apply)"}: ` +
      `всего фото ${photos.length}; оставить ${stats.keep}; пережать ${stats.compress}; удалить по сроку ${stats.delete}; ` +
      `файл не найден ${stats.missing}${apply ? `; освобождено ${mb(stats.savedBytes)} МБ` : ""}`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());

// Что делать с фото чека по его возрасту. Чистая функция — см. photo-policy.test.ts.
import { PHOTO_ARCHIVE_SKIP_BYTES, PHOTO_COMPRESS_AFTER_DAYS } from "@/config/app";

export type PhotoAction = "keep" | "compress" | "delete";

export function photoAction(ageDays: number, sizeBytes: number, retentionDays: number): PhotoAction {
  if (ageDays >= retentionDays) return "delete";
  if (ageDays >= PHOTO_COMPRESS_AFTER_DAYS && sizeBytes > PHOTO_ARCHIVE_SKIP_BYTES) return "compress";
  return "keep";
}

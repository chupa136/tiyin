// Сжатие фото на телефоне перед отправкой (TZ 3.1). Только для браузера.
import { PHOTO_MAX_SIDE, PHOTO_QUALITY, PHOTO_TARGET_BYTES } from "@/config/app";

/** Размер с сохранением пропорций: длинная сторона не больше maxSide. */
export function fitSize(width: number, height: number, maxSide = PHOTO_MAX_SIDE) {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

async function decode(file: Blob): Promise<ImageBitmap | HTMLImageElement> {
  // createImageBitmap учитывает поворот из EXIF (фото с iPhone не лягут набок).
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch {
      // старый Safari — запасной путь ниже
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function toBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob failed"))), "image/jpeg", quality),
  );
}

/** Любое фото → JPEG ~1280px. Если вышло больше цели — снижаем качество, но не ниже 0.5. */
export async function compressImage(file: Blob): Promise<Blob> {
  const source = await decode(file);
  const { width, height } = fitSize(source.width, source.height);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.drawImage(source, 0, 0, width, height);
  if ("close" in source) source.close();

  let quality = PHOTO_QUALITY;
  let blob = await toBlob(canvas, quality);
  while (blob.size > PHOTO_TARGET_BYTES && quality > 0.5) {
    quality = Math.round((quality - 0.1) * 10) / 10;
    blob = await toBlob(canvas, quality);
  }
  return blob;
}

/** Отправить фото к отчёту. true — загружено. */
export async function uploadPhoto(reportId: string, photo: Blob): Promise<boolean> {
  const body = new FormData();
  body.append("photo", photo, `${reportId}.jpg`);
  try {
    const res = await fetch(`/api/reports/${reportId}/photo`, { method: "POST", body });
    return res.ok;
  } catch {
    return false;
  }
}

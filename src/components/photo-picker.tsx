"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ErrorText } from "@/components/ui";
import { useT } from "@/i18n/client";
import { compressImage } from "@/lib/image";

/**
 * Выбор фото: камера или галерея. Сразу сжимает (~1280px JPEG) и отдаёт Blob наверх.
 * `highlight` — подсветить (для QR).
 */
export function PhotoPicker({
  value,
  onChange,
  highlight = false,
  label,
}: {
  value: Blob | null;
  onChange: (photo: Blob | null) => void;
  highlight?: boolean;
  label?: string;
}) {
  const t = useT();
  label ??= t.photo.title;
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string>();
  const preview = useMemo(() => (value ? URL.createObjectURL(value) : undefined), [value]);
  // Освобождаем память старого превью
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setError(undefined);
    setProcessing(true);
    try {
      onChange(await compressImage(file));
    } catch {
      setError(t.photo.failed);
    } finally {
      setProcessing(false);
      if (cameraRef.current) cameraRef.current.value = "";
      if (galleryRef.current) galleryRef.current.value = "";
    }
  }

  const btn = "flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border bg-surface text-base font-medium";

  return (
    <div
      className={`flex flex-col gap-2 rounded-xl p-2 ${highlight && !value ? "bg-accent/5 ring-2 ring-accent/40" : ""}`}
    >
      <span className="text-sm font-medium text-muted">
        {label}
        {highlight && !value && <span className="text-accent"> · {t.photo.qrHint}</span>}
      </span>

      {/* capture="environment" — сразу задняя камера; без capture — выбор из галереи */}
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => onFile(e.target.files?.[0])} />
      <input ref={galleryRef} type="file" accept="image/*" hidden onChange={(e) => onFile(e.target.files?.[0])} />

      {preview ? (
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- локальный blob: URL, next/image не нужен */}
          <img src={preview} alt={t.photo.alt} className="h-20 w-20 rounded-lg border border-border object-cover" />
          <span className="tabular flex-1 text-sm text-muted">{t.photo.sizeKb(Math.round(value!.size / 1024))}</span>
          <button type="button" onClick={() => onChange(null)} className="min-h-11 px-3 text-sm font-medium text-danger">
            {t.photo.remove}
          </button>
        </div>
      ) : processing ? (
        <span className="min-h-11 text-sm text-muted">{t.photo.processing}</span>
      ) : (
        <div className="flex gap-2">
          <button type="button" className={`${btn} border-border`} onClick={() => cameraRef.current?.click()}>
            📷 {t.photo.camera}
          </button>
          <button type="button" className={`${btn} border-border`} onClick={() => galleryRef.current?.click()}>
            🖼 {t.photo.gallery}
          </button>
        </div>
      )}
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

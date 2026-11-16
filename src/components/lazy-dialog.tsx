"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Модальное окно, которое появляется в странице только когда открыто.
 * Раньше у каждой кнопки админки было своё скрытое окно — на 500 сотрудниках это мегабайты HTML.
 */
export function LazyDialog({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (open) ref.current?.showModal();
  }, [open]);
  if (!open) return null;
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && ref.current?.close()}
      className="m-auto w-[min(92vw,26rem)] rounded-3xl border border-border bg-surface p-0 text-foreground shadow-2xl backdrop:bg-black/50"
    >
      {children}
    </dialog>
  );
}

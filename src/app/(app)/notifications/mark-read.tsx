"use client";

import { useEffect } from "react";
import { markAllReadAction } from "./actions";

/** Отмечает уведомления прочитанными после показа (запись — действием, а не во время рендера). */
export function MarkRead() {
  useEffect(() => {
    void markAllReadAction();
  }, []);
  return null;
}

"use client";

import { useEffect, useId, useState, type InputHTMLAttributes, type PointerEvent } from "react";
import { Icon } from "@/components/icons";
import { Input } from "@/components/ui";
import { useT } from "@/i18n/client";

/**
 * Поле пароля с «глазом» справа (TZ 12е Ж14): нажал и держишь — пароль виден, отпустил — снова точки.
 * Не переключатель. Скрывается и когда палец/мышь ушли с кнопки, и когда окно потеряло фокус.
 * Кнопка не забирает фокус у поля (клавиатура телефона не прячется) и не отправляет форму.
 */
export function PasswordField({
  label,
  hint,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "id"> & { label: string; hint?: string }) {
  const t = useT();
  const id = useId();
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (!shown) return;
    const hide = () => setShown(false);
    const onVisibility = () => {
      if (document.visibilityState !== "visible") hide();
    };
    // Отпустили где угодно (не только над кнопкой), ушли из окна/приложения
    window.addEventListener("pointerup", hide);
    window.addEventListener("pointercancel", hide);
    window.addEventListener("blur", hide);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pointerup", hide);
      window.removeEventListener("pointercancel", hide);
      window.removeEventListener("blur", hide);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [shown]);

  const press = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    // Без этого кнопка забрала бы фокус у поля (на телефоне спряталась бы клавиатура)
    e.preventDefault();
    // Пальцу браузер «привязывает» все движения к кнопке — тогда уход пальца с кнопки не заметить
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    setShown(true);
  };
  const release = () => setShown(false);

  // Подпись — через htmlFor, а не обёрткой <label>: иначе название кнопки вошло бы в название поля
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-muted">
        {label}
      </label>
      <div className="relative">
        <Input {...props} id={id} type={shown ? "text" : "password"} className="pr-12" />
        <button
          type="button"
          aria-label={t.password.show}
          aria-pressed={shown}
          onPointerDown={press}
          onPointerUp={release}
          onPointerLeave={release}
          onPointerCancel={release}
          // Клавиатура: держишь пробел/Enter — виден
          onKeyDown={(e) => {
            if (e.key === " " || e.key === "Enter") {
              e.preventDefault();
              setShown(true);
            }
          }}
          onKeyUp={release}
          onBlur={release}
          // Долгое нажатие на телефоне не должно открывать меню или выделять текст
          onContextMenu={(e) => e.preventDefault()}
          className={`absolute inset-y-0 right-0 flex w-12 touch-none select-none items-center justify-center rounded-r-2xl transition [-webkit-touch-callout:none] ${
            shown ? "text-accent" : "text-muted active:text-accent"
          }`}
        >
          <Icon name="eye" className="size-5" strokeWidth={shown ? 2.4 : 1.9} />
        </button>
      </div>
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </div>
  );
}

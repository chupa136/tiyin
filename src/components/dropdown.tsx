"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { Icon } from "@/components/icons";

export type DropdownOption = { value: string; label: string };

/**
 * Выпадающий список в стиле приложения вместо системного <select>
 * (системный в тёмной теме Windows — белые квадраты, а скругление обрезает подсветку).
 * Управляемый (value + onChange) или для обычной формы (defaultValue + name → скрытое поле).
 */
export function Dropdown({
  options,
  value,
  defaultValue,
  onChange,
  name,
  ariaLabel,
  disabled = false,
  size = "md",
  className = "",
}: {
  options: DropdownOption[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  name?: string;
  ariaLabel: string;
  disabled?: boolean;
  size?: "sm" | "md";
  className?: string;
}) {
  const [inner, setInner] = useState(defaultValue ?? options[0]?.value ?? "");
  const current = value ?? inner;
  const [open, setOpen] = useState(false);
  const [place, setPlace] = useState<CSSProperties>({});
  const ref = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listId = useId();
  const label = options.find((o) => o.value === current)?.label ?? "";

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Список — поверх страницы (position: fixed), не внутри карточки или таблицы с прокруткой:
  // иначе у последних строк он прятался внизу и приходилось крутить (TZ 12д А2).
  // Снизу мало места — открывается вверх.
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const r = buttonRef.current?.getBoundingClientRect();
      if (!r) return;
      const gap = 6;
      const want = Math.min(288, options.length * 40 + 16);
      const below = window.innerHeight - r.bottom - gap;
      const up = below < want && r.top - gap > below;
      const width = Math.max(r.width, 192);
      const left = Math.min(r.left, window.innerWidth - width - 8);
      setPlace({
        position: "fixed",
        left: Math.max(8, left),
        width,
        maxHeight: Math.max(120, Math.min(288, up ? r.top - gap - 8 : below - 8)),
        ...(up ? { bottom: window.innerHeight - r.top + gap } : { top: r.bottom + gap }),
      });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, options.length]);

  function pick(v: string) {
    setOpen(false);
    if (value === undefined) setInner(v);
    if (v !== current) onChange?.(v);
  }

  const box =
    size === "sm"
      ? "min-h-9 rounded-xl px-3 text-sm"
      : "min-h-12 rounded-2xl px-4 text-base";

  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        ref={buttonRef}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((v) => !v)}
        className={`flex w-full items-center justify-between gap-2 border border-border bg-surface text-left transition hover:border-accent/50 disabled:opacity-50 ${box} ${
          open ? "border-accent ring-4 ring-accent/15" : ""
        }`}
      >
        <span className="truncate">{label}</span>
        <Icon name="chevronDown" className={`size-4 shrink-0 text-accent transition ${open ? "rotate-180" : ""}`} strokeWidth={2.4} />
      </button>
      {name && <input type="hidden" name={name} value={current} />}

      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label={ariaLabel}
          style={place}
          className="z-50 overflow-auto rounded-2xl border border-border bg-surface p-1.5 shadow-xl"
        >
          {options.map((o) => {
            const active = o.value === current;
            return (
              <li key={o.value} role="option" aria-selected={active}>
                <button
                  type="button"
                  onClick={() => pick(o.value)}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-sm transition ${
                    active ? "bg-accent/10 font-medium text-accent" : "hover:bg-surface-2"
                  }`}
                >
                  <span>{o.label}</span>
                  {active && <Icon name="check" className="size-4 shrink-0" strokeWidth={2.4} />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

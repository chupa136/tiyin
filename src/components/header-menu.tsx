"use client";

// Заголовок колонки таблицы, который нажимается (TZ 12д Б2): меню «Сортировка» и «Показать».
// Пункты — готовые ссылки (их считает сервер), выбор хранится в адресе страницы.
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { Icon } from "@/components/icons";

export type HeaderMenuItem = { label: string; href: string; active: boolean };
export type HeaderMenuGroup = { title: string; items: HeaderMenuItem[] };

export function HeaderMenu({
  label,
  groups,
  sorted,
  filtered,
  align = "left",
}: {
  label: string;
  groups: HeaderMenuGroup[];
  /** Колонка отсортирована: ↑ / ↓ */
  sorted?: "asc" | "desc";
  /** По колонке стоит фильтр — подсвечено */
  filtered?: boolean;
  align?: "left" | "right";
}) {
  const [open, setOpen] = useState(false);
  const [place, setPlace] = useState<CSSProperties>({});
  const ref = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Меню поверх страницы: таблица прокручивается вбок и обрезала бы его
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const r = btn.current?.getBoundingClientRect();
      if (!r) return;
      const width = 240;
      const left = align === "right" ? r.right - width : r.left;
      const below = window.innerHeight - r.bottom - 6;
      setPlace({
        position: "fixed",
        top: r.bottom + 6,
        left: Math.max(8, Math.min(left, window.innerWidth - width - 8)),
        width,
        maxHeight: Math.max(160, below - 8),
      });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, align]);

  const active = !!sorted || !!filtered;
  return (
    <div ref={ref} className={`inline-flex ${align === "right" ? "justify-end" : ""}`}>
      <button
        ref={btn}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex items-center gap-1 rounded-lg px-1.5 py-1 uppercase tracking-wide transition hover:bg-surface hover:text-foreground ${
          active ? "text-accent" : ""
        }`}
      >
        {label}
        {sorted ? (
          <span aria-hidden className="text-sm leading-none">
            {sorted === "asc" ? "↑" : "↓"}
          </span>
        ) : (
          <Icon name="chevronDown" className="size-3.5" strokeWidth={2.4} />
        )}
        {filtered && <span aria-hidden className="size-1.5 rounded-full bg-accent" />}
      </button>
      {open && (
        <div
          role="menu"
          style={place}
          className="z-50 overflow-auto rounded-2xl border border-border bg-surface p-1.5 text-sm normal-case tracking-normal text-foreground shadow-xl"
        >
          {groups
            .filter((g) => g.items.length > 0)
            .map((g) => (
              <div key={g.title} className="py-1">
                <div className="px-3 pb-1 text-xs font-semibold uppercase tracking-wide text-muted">{g.title}</div>
                {g.items.map((i) => (
                  <Link
                    key={i.href + i.label}
                    href={i.href}
                    role="menuitem"
                    onClick={() => setOpen(false)}
                    className={`flex items-center justify-between gap-3 rounded-xl px-3 py-2 font-normal transition ${
                      i.active ? "bg-accent/10 font-medium text-accent" : "hover:bg-surface-2"
                    }`}
                  >
                    <span className="truncate">{i.label}</span>
                    {i.active && <Icon name="check" className="size-4 shrink-0" strokeWidth={2.4} />}
                  </Link>
                ))}
              </div>
            ))}
        </div>
      )}
    </div>
  );
}

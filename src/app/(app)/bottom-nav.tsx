"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { MouseEvent } from "react";
import { Icon, type IconName } from "@/components/icons";

/** center — большая круглая кнопка посередине (главное действие: новый отчёт). */
export type NavItem = { href: string; label: string; icon: IconName; center?: boolean };

// Без сети переход внутри приложения не загрузит данные — открываем страницу целиком, её отдаст Service Worker из кэша
function offlineHardNav(e: MouseEvent<HTMLAnchorElement>, href: string) {
  if (!navigator.onLine) {
    e.preventDefault();
    window.location.assign(href);
  }
}

/**
 * Главная кнопка «Новый»: чек с зубчатым низом и плюсом — та же форма, что у иконки приложения
 * («добавить чек»). Небольшая, чуть выше линии меню; при нажатии слегка «вжимается».
 */
function ReceiptPlus({ active }: { active: boolean }) {
  return (
    <svg
      viewBox="0 0 48 54"
      aria-hidden
      className={`h-[50px] w-[44px] drop-shadow-[0_4px_10px_rgb(13_148_136/0.35)] transition group-active:scale-90 ${
        active ? "" : "opacity-95"
      }`}
    >
      <defs>
        <linearGradient id="receipt-plus-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#14b8a6" />
          <stop offset="60%" stopColor="#0f766e" />
          <stop offset="100%" stopColor="#115e59" />
        </linearGradient>
      </defs>
      <path
        d="M10 1h28a9 9 0 0 1 9 9v38l-5.75-3.5L35.5 48l-5.75-3.5L24 48l-5.75-3.5L12.5 48l-5.75-3.5L1 48V10a9 9 0 0 1 9-9z"
        fill="url(#receipt-plus-bg)"
        strokeLinejoin="round"
      />
      <path d="M24 13v20M14 23h20" stroke="white" strokeWidth={3.4} strokeLinecap="round" />
    </svg>
  );
}

export function BottomNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  // Самый точный пункт: «Быстрые» (/settings/services) не должен подсвечивать ещё и «Ещё» (/settings)
  const activeHref = items
    .filter((i) => pathname === i.href || pathname.startsWith(`${i.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  return (
    <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-border/70 bg-surface/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl">
      <ul className="mx-auto flex max-w-md px-1">
        {items.map((item) => {
          const active = item.href === activeHref;
          if (item.center) {
            return (
              <li key={item.href} className="flex flex-1 justify-center">
                <Link
                  href={item.href}
                  aria-label={item.label}
                  aria-current={active ? "page" : undefined}
                  onClick={(e) => offlineHardNav(e, item.href)}
                  className="group -mt-3 flex select-none flex-col items-center gap-0.5 text-[11px] font-semibold text-accent"
                >
                  <ReceiptPlus active={active} />
                  {item.label}
                </Link>
              </li>
            );
          }
          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                onClick={(e) => offlineHardNav(e, item.href)}
                className={`flex min-h-16 select-none flex-col items-center justify-center gap-1 text-[11px] font-medium transition active:scale-95 ${
                  active ? "text-accent" : "text-muted"
                }`}
              >
                <span
                  className={`flex h-8 w-14 items-center justify-center rounded-full transition-colors ${
                    active ? "bg-accent/15" : ""
                  }`}
                >
                  <Icon name={item.icon} className="size-[22px]" strokeWidth={active ? 2.2 : 1.9} />
                </span>
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

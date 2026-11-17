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
                  className="-mt-6 flex select-none flex-col items-center gap-1 text-[11px] font-semibold text-accent transition active:scale-95"
                >
                  <span className="flex size-16 items-center justify-center rounded-full bg-accent text-accent-foreground shadow-lg shadow-accent/30 ring-4 ring-background">
                    <Icon name={item.icon} className="size-8" strokeWidth={2.4} />
                  </span>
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

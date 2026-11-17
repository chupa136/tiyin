"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { t } from "@/i18n";

const items = [
  { href: "/admin", label: t.admin.nav.overview },
  { href: "/admin/reports", label: t.admin.nav.reports },
  { href: "/admin/users", label: t.admin.nav.users },
  { href: "/admin/notify", label: t.admin.nav.notify },
  { href: "/admin/log", label: t.admin.nav.log },
];

/** Разделы админки: вертикально слева на компьютере, полоской вкладок на телефоне. */
export function AdminNav({ vertical }: { vertical: boolean }) {
  return <NavLinks vertical={vertical} pathname={usePathname()} />;
}

/** Без подсветки — пока адрес неизвестен (заглушка для <Suspense>). */
export function AdminNavFallback({ vertical }: { vertical: boolean }) {
  return <NavLinks vertical={vertical} pathname="" />;
}

function NavLinks({ vertical, pathname }: { vertical: boolean; pathname: string }) {
  const isActive = (href: string) => (href === "/admin" ? pathname === "/admin" || pathname.startsWith("/admin/orgs") : pathname.startsWith(href));

  return (
    <nav className={vertical ? "flex flex-col gap-1" : "flex gap-1 overflow-x-auto"}>
      {items.map((i) => (
        <Link
          key={i.href}
          href={i.href}
          className={`whitespace-nowrap rounded-xl px-3 py-2 text-sm font-medium transition ${
            isActive(i.href) ? "bg-accent/15 text-accent" : "text-muted hover:bg-surface-2 hover:text-foreground"
          }`}
        >
          {i.label}
        </Link>
      ))}
    </nav>
  );
}

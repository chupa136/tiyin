"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { useT } from "@/i18n/client";
import type { Dictionary } from "@/i18n";
import type { AdminCounts } from "@/lib/admin";

const items = (t: Dictionary) => [
  { href: "/admin", label: t.admin.nav.overview },
  { href: "/admin/reports", label: t.admin.nav.reports },
  { href: "/admin/users", label: t.admin.nav.users },
  { href: "/admin/notify", label: t.admin.nav.notify },
  { href: "/admin/payouts", label: t.admin.nav.payouts },
  { href: "/admin/feedback", label: t.admin.nav.feedback, count: "feedback" as const },
  { href: "/admin/log", label: t.admin.nav.log },
];

// Счётчики в меню (TZ 12е Ж11): одно состояние на оба меню (слева и вкладки сверху), опрос раз в 20 с,
// при переходе между разделами и при возврате на вкладку — как колокольчик у сотрудников.
const POLL_MS = 20_000;
let counts: AdminCounts | null = null;
let lastPoll = 0;
let timer: number | undefined;
const listeners = new Set<() => void>();

async function poll() {
  if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
  lastPoll = Date.now();
  try {
    const res = await fetch("/api/admin/counts", { cache: "no-store" });
    if (!res.ok) return;
    const next = (await res.json()) as AdminCounts;
    if (next.feedback !== counts?.feedback) {
      counts = next;
      listeners.forEach((l) => l());
    }
  } catch {
    // нет сети — спросим в следующий раз
  }
}

const onWake = () => {
  if (document.visibilityState === "visible") void poll();
};

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    timer = window.setInterval(() => void poll(), POLL_MS);
    document.addEventListener("visibilitychange", onWake);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onWake);
    }
  };
}

/** Разделы админки: вертикально слева на компьютере, полоской вкладок на телефоне. */
export function AdminNav({ vertical, initial }: { vertical: boolean; initial: AdminCounts }) {
  const live = useSyncExternalStore(subscribe, () => counts ?? initial, () => initial);
  const pathname = usePathname();
  // Свежие цифры с сервера (страница обновилась после действия, например «принят» у отзыва)
  useEffect(() => {
    if (counts?.feedback === initial.feedback) return;
    counts = initial;
    listeners.forEach((l) => l());
  }, [initial]);
  // Перешёл в другой раздел (например, разобрал отзыв) — сразу свежая цифра, но не чаще раза в 3 с
  useEffect(() => {
    if (Date.now() - lastPoll > 3_000) void poll();
  }, [pathname]);
  return <NavLinks vertical={vertical} pathname={pathname} counts={live} />;
}

/** Без подсветки и цифр — пока адрес неизвестен (заглушка для <Suspense>). */
export function AdminNavFallback({ vertical }: { vertical: boolean }) {
  return <NavLinks vertical={vertical} pathname="" counts={null} />;
}

function NavLinks({ vertical, pathname, counts }: { vertical: boolean; pathname: string; counts: AdminCounts | null }) {
  const t = useT();
  const isActive = (href: string) => (href === "/admin" ? pathname === "/admin" || pathname.startsWith("/admin/orgs") : pathname.startsWith(href));

  return (
    <nav className={vertical ? "flex flex-col gap-1" : "flex gap-1 overflow-x-auto"}>
      {items(t).map((i) => {
        const n = i.count && counts ? counts[i.count] : 0;
        return (
          <Link
            key={i.href}
            href={i.href}
            aria-label={n ? `${i.label}. ${t.admin.newCount(n)}` : undefined}
            className={`flex items-center justify-between gap-2 whitespace-nowrap rounded-xl px-3 py-2 text-sm font-medium transition ${
              isActive(i.href) ? "bg-accent/15 text-accent" : "text-muted hover:bg-surface-2 hover:text-foreground"
            }`}
          >
            {i.label}
            {/* Тот же значок, что у колокольчика */}
            {n > 0 && (
              <span className="tabular flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold leading-none text-accent-foreground">
                {n > 99 ? "99+" : n}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

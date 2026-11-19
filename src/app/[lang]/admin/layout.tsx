import Link from "next/link";
import { Suspense } from "react";
import { APP_NAME } from "@/config/app";
import { getT } from "@/i18n/server";
import { adminCounts, requireAdmin } from "@/lib/admin";
import { LangSwitcher } from "@/components/lang-switcher";
import { LogoutButton } from "../(app)/settings/logout-button";
import { AdminNav, AdminNavFallback } from "./admin-nav";

// Админка — как сайт для компьютера: меню слева, широкая рабочая область.
// На телефоне меню превращается в полоску вкладок сверху.
export default async function AdminLayout({ children }: LayoutProps<"/[lang]/admin">) {
  const t = await getT();
  return (
    <div className="min-h-dvh lg:flex">
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-6 border-r border-border bg-surface p-4 lg:flex">
        <div>
          <div className="text-lg font-bold tracking-tight text-accent">{APP_NAME}</div>
          <div className="text-xs text-muted">{t.admin.title}</div>
        </div>
        <Suspense fallback={<AdminNavFallback vertical />}>
          <Nav vertical />
        </Suspense>
        <div className="mt-auto flex flex-col gap-2 text-sm">
          <LangSwitcher compact />
          <Suspense fallback={null}>
            <WhoAmI />
          </Suspense>
          <Link href="/settings/password" className="text-muted hover:text-foreground">
            {t.settings.changePassword}
          </Link>
          <LogoutButton />
        </div>
      </aside>

      <header className="sticky top-0 z-10 flex flex-col gap-2 border-b border-border bg-background/90 px-4 pb-2 pt-[calc(0.75rem+env(safe-area-inset-top))] backdrop-blur-xl lg:hidden">
        <div className="flex items-center justify-between">
          <span className="font-bold text-accent">
            {APP_NAME} · {t.admin.title}
          </span>
          <Link href="/settings" className="text-sm text-muted">
            {t.settings.title}
          </Link>
        </div>
        <Suspense fallback={<AdminNavFallback vertical={false} />}>
          <Nav vertical={false} />
        </Suspense>
      </header>

      <main className="mx-auto flex w-full min-w-0 max-w-7xl flex-1 flex-col gap-6 p-4 lg:p-8">{children}</main>
    </div>
  );
}

/** Меню с начальными цифрами (новые отзывы) — дальше они обновляются сами (TZ 12е Ж11). */
async function Nav({ vertical }: { vertical: boolean }) {
  await requireAdmin();
  return <AdminNav vertical={vertical} initial={await adminCounts()} />;
}

async function WhoAmI() {
  const user = await requireAdmin();
  return (
    <div className="rounded-xl bg-surface-2 px-3 py-2">
      <div className="font-medium">{user.name}</div>
      <div className="text-xs text-muted">@{user.login}</div>
    </div>
  );
}

import { Suspense } from "react";
import { APP_NAME } from "@/config/app";
import { t } from "@/i18n";
import { getContext } from "@/lib/context";
import { isManagerial } from "@/lib/permissions";
import { BottomNav, type NavItem } from "./bottom-nav";
import { OrgSwitcher } from "./org-switcher";

// Оболочка статическая; всё, что зависит от пользователя, — за <Suspense> (см. TZ 5, Cache Components).
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col">
      <header className="sticky top-0 z-10 flex min-h-14 items-center justify-between gap-2 border-b border-border bg-surface px-4">
        <Suspense fallback={<span className="text-lg font-semibold text-accent">{APP_NAME}</span>}>
          <HeaderContent />
        </Suspense>
      </header>
      <main className="flex flex-1 flex-col gap-4 px-4 pb-24 pt-4">{children}</main>
      <Suspense fallback={null}>
        <Nav />
      </Suspense>
    </div>
  );
}

async function HeaderContent() {
  const { user, memberships, current } = await getContext(true);

  return (
    <>
      {current && memberships.length > 1 ? (
        <OrgSwitcher
          current={current.organizationId}
          options={memberships.map((m) => ({ id: m.organizationId, name: m.orgName }))}
        />
      ) : (
        <span className="truncate text-lg font-semibold">{current?.orgName ?? APP_NAME}</span>
      )}
      <span className="shrink-0 text-right text-xs leading-tight text-muted">
        {user.name}
        <br />
        {current ? t.roles[current.role] : user.isAdmin ? t.roles.ADMIN : ""}
      </span>
    </>
  );
}

async function Nav() {
  const { user, current } = await getContext(true);
  if (user.mustChangePassword) return null;

  let items: NavItem[];
  if (!current) {
    items = [
      ...(user.isAdmin ? [{ href: "/admin", label: t.admin.title, icon: "⚙️" }] : []),
      { href: "/settings", label: t.nav.settings, icon: "☰" },
    ];
  } else if (isManagerial(current.role)) {
    items = [
      { href: "/stats", label: t.nav.today, icon: "📊" },
      { href: "/reports", label: t.nav.reports, icon: "🧾" },
      { href: "/report/new", label: t.nav.newReport, icon: "➕" },
      { href: "/team", label: t.nav.team, icon: "👥" },
      { href: "/settings", label: t.nav.settings, icon: "☰" },
    ];
  } else {
    items = [
      { href: "/report/new", label: t.nav.newReport, icon: "➕" },
      { href: "/reports", label: t.nav.myReports, icon: "🧾" },
      { href: "/stats", label: t.nav.myStats, icon: "📊" },
      { href: "/settings", label: t.nav.settings, icon: "☰" },
    ];
  }
  return <BottomNav items={items} />;
}

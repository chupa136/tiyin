import { Suspense } from "react";
import { OutboxSync } from "@/components/outbox";
import { APP_NAME } from "@/config/app";
import { t } from "@/i18n";
import { getContext } from "@/lib/context";
import { isManagerial } from "@/lib/permissions";
import { AccountMenu } from "./account-menu";
import { BottomNav, type NavItem } from "./bottom-nav";
import { OrgSwitcher } from "./org-switcher";

// Оболочка статическая; всё, что зависит от пользователя, — за <Suspense> (см. TZ 5, Cache Components).
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col">
      <header className="sticky top-0 z-10 flex min-h-14 items-center justify-between gap-3 border-b border-border/70 bg-background/80 px-4 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
        <Suspense fallback={<span className="text-lg font-bold tracking-tight text-accent">{APP_NAME}</span>}>
          <HeaderContent />
        </Suspense>
      </header>
      <Suspense fallback={null}>
        <Outbox />
      </Suspense>
      <main className="flex flex-1 flex-col gap-4 px-4 pb-28 pt-4">{children}</main>
      <Suspense
        fallback={
          <div className="fixed inset-x-0 bottom-0 z-10 h-[calc(4rem+env(safe-area-inset-bottom))] border-t border-border/70 bg-surface/85 backdrop-blur-xl" />
        }
      >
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
        <span className="truncate text-lg font-bold tracking-tight">{current?.orgName ?? APP_NAME}</span>
      )}
      <AccountMenu
        name={user.name}
        login={user.login}
        isAdmin={user.isAdmin}
        roleLabel={current ? t.roles[current.role] : user.isAdmin ? t.roles.ADMIN : ""}
      />
    </>
  );
}

/** Очередь отчётов на телефоне: полоса «ждут отправки» и фоновая отправка. */
async function Outbox() {
  const { user } = await getContext(true);
  return <OutboxSync userId={user.id} />;
}

async function Nav() {
  const { user, current } = await getContext(true);
  if (user.mustChangePassword) return null;

  let items: NavItem[];
  if (!current) {
    items = [
      ...(user.isAdmin ? [{ href: "/admin", label: t.admin.title, icon: "shield" } satisfies NavItem] : []),
      { href: "/settings", label: t.nav.settings, icon: "menu" },
    ];
  } else if (isManagerial(current.role)) {
    // «Новый» — большая кнопка по центру (как в банковских приложениях): по 2 пункта с каждой стороны
    items = [
      { href: "/stats", label: t.nav.today, icon: "chart" },
      { href: "/reports", label: t.nav.reports, icon: "receipt" },
      { href: "/report/new", label: t.nav.newReport, icon: "plusBare", center: true },
      { href: "/team", label: t.nav.team, icon: "users" },
      { href: "/settings", label: t.nav.settings, icon: "menu" },
    ];
  } else {
    items = [
      { href: "/reports", label: t.nav.myReports, icon: "receipt" },
      { href: "/stats", label: t.nav.myStats, icon: "chart" },
      { href: "/report/new", label: t.nav.newReport, icon: "plusBare", center: true },
      { href: "/settings/services", label: t.nav.quick, icon: "bolt" },
      { href: "/settings", label: t.nav.settings, icon: "menu" },
    ];
  }
  return <BottomNav items={items} />;
}

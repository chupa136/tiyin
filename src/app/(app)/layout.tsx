import Link from "next/link";
import { Suspense } from "react";
import { Icon } from "@/components/icons";
import { OutboxSync } from "@/components/outbox";
import { APP_NAME } from "@/config/app";
import { t } from "@/i18n";
import { getContext } from "@/lib/context";
import { formatDay, todayInBishkek } from "@/lib/dates";
import { unreadCount } from "@/lib/notifications";
import { isManagerial } from "@/lib/permissions";
import { subscriptionStatus } from "@/lib/subscription";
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
        <SubscriptionBanner />
      </Suspense>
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
  const showBell = !user.isAdmin && !user.mustChangePassword;
  const unread = showBell ? await unreadCount(user.id) : 0;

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
      <div className="flex shrink-0 items-center gap-1">
        {showBell && <Bell count={unread} />}
        <AccountMenu
          name={user.name}
          login={user.login}
          isAdmin={user.isAdmin}
          roleLabel={current ? t.roles[current.role] : user.isAdmin ? t.roles.ADMIN : ""}
        />
      </div>
    </>
  );
}

/** Колокольчик: уведомления от админа, цифра — сколько непрочитанных. */
function Bell({ count }: { count: number }) {
  return (
    <Link
      href="/notifications"
      aria-label={count ? `${t.notifications.bell}. ${t.notifications.unread(count)}` : t.notifications.bell}
      className="relative flex size-10 items-center justify-center rounded-full text-muted transition active:scale-90 active:bg-surface-2"
    >
      <Icon name="bell" className="size-[22px]" />
      {count > 0 && (
        <span className="tabular absolute right-0.5 top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold leading-none text-white">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}

/**
 * Подписка: владельцу и управляющему — жёлтая полоса за неделю до конца, красная после.
 * Приложение при этом работает как обычно (решение пользователя: не блокировать).
 */
async function SubscriptionBanner() {
  const { current } = await getContext(true);
  if (!current || !isManagerial(current.role)) return null;
  const s = subscriptionStatus(current.paidUntil, todayInBishkek());
  if (s.kind === "none" || s.kind === "ok") return null;
  const expired = s.kind === "expired";
  const text = expired
    ? t.subscription.expired(formatDay(s.until))
    : s.daysLeft === 1
      ? t.subscription.lastDay(formatDay(s.until))
      : t.subscription.soon(s.daysLeft, formatDay(s.until));
  return (
    <div className="px-4 pt-3">
      <div
        role="alert"
        className={`rounded-2xl px-3 py-2 text-sm font-medium ${expired ? "border border-danger/50 bg-danger/15 font-semibold text-danger" : "bg-warning/15 text-warning"}`}
      >
        {text} {t.subscription.contact}
      </div>
    </div>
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

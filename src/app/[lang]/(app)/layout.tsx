import { Suspense } from "react";
import { ContextWatcher, NotificationBanner, NotificationBell, PayoutBanner } from "@/components/notification-bell";
import { OutboxSync } from "@/components/outbox";
import { APP_NAME } from "@/config/app";
import { getT } from "@/i18n/server";
import { getContext } from "@/lib/context";
import { formatDay, todayInBishkek } from "@/lib/dates";
import { roleLabel } from "@/lib/job-title";
import { unreadState } from "@/lib/notifications";
import { needsOrgPick } from "@/lib/org-pick";
import { isManagerial } from "@/lib/permissions";
import { subscriptionStatus, subscriptionTone } from "@/lib/subscription";
import { AccountMenu } from "./account-menu";
import { BottomNav, type NavItem } from "./bottom-nav";
import { OrgPick } from "./org-pick";
import { OrgSwitcher } from "./org-switcher";

// Оболочка статическая; всё, что зависит от пользователя, — за <Suspense> (см. TZ 5, Cache Components).
export default function AppLayout({ children }: LayoutProps<"/[lang]">) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col">
      <header className="sticky top-0 z-10 flex min-h-14 items-center justify-between gap-3 border-b border-border/70 bg-background/80 px-4 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
        <Suspense fallback={<span className="text-lg font-bold tracking-tight text-accent">{APP_NAME}</span>}>
          <HeaderContent />
        </Suspense>
      </header>
      <Suspense fallback={null}>
        <NewPayoutBanner />
      </Suspense>
      <Suspense fallback={null}>
        <NewNotificationBanner />
      </Suspense>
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
      <Suspense fallback={null}>
        <DailyOrgPick />
      </Suspense>
    </div>
  );
}

async function HeaderContent() {
  const t = await getT();
  const { user, memberships, current } = await getContext(true);
  const showBell = !user.isAdmin && !user.mustChangePassword;
  const unread = showBell ? await unreadState(user.id) : null;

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
        {unread && <NotificationBell initial={unread} />}
        {unread && <ContextWatcher initial={unread} />}
        <AccountMenu
          name={user.name}
          login={user.login}
          isAdmin={user.isAdmin}
          roleLabel={current ? roleLabel(t, current.role, current.title) : user.isAdmin ? t.roles.ADMIN : ""}
        />
      </div>
    </>
  );
}

/** «Выберите точку» раз в день (с 6:00), если человек работает в 2+ точках и не только владелец (TZ 12е Ж6). */
async function DailyOrgPick() {
  const t = await getT();
  const { user, memberships, current } = await getContext(true);
  if (!current || user.mustChangePassword) return null;
  // Сначала сессия (getContext), потом «сейчас» — см. TZ 5 «Порядок в серверных компонентах»
  if (!needsOrgPick(memberships.map((m) => m.role), user.orgPickedOn)) return null;
  return (
    <OrgPick
      current={current.organizationId}
      options={memberships.map((m) => ({ id: m.organizationId, name: m.orgName, role: roleLabel(t, m.role, m.title) }))}
    />
  );
}

/** Зелёная полоса «Новое уведомление» — у всех, кроме админа. */
async function NewNotificationBanner() {
  const { user } = await getContext(true);
  if (user.isAdmin || user.mustChangePassword) return null;
  return <NotificationBanner initial={await unreadState(user.id)} />;
}

/** Зелёная табличка выплаты: «Получил / Не получал» — у того, кому отправили. */
async function NewPayoutBanner() {
  const { user } = await getContext(true);
  if (user.isAdmin || user.mustChangePassword) return null;
  return <PayoutBanner initial={await unreadState(user.id)} />;
}

/**
 * Подписка — только владельцу: жёлтая полоса за 7 дней до конца, красная за ≤ 3 дня и после срока.
 * Приложение при этом работает как обычно (решение пользователя: не блокировать).
 */
async function SubscriptionBanner() {
  const t = await getT();
  const { current } = await getContext(true);
  if (current?.role !== "OWNER") return null;
  const s = subscriptionStatus(current.paidUntil, todayInBishkek());
  const tone = subscriptionTone(s);
  if (!tone || s.kind === "none" || s.kind === "ok") return null;
  const expired = s.kind === "expired";
  const red = tone === "danger";
  const text = expired
    ? t.subscription.expired(formatDay(s.until, t.lang))
    : s.daysLeft === 1
      ? t.subscription.lastDay(formatDay(s.until, t.lang))
      : t.subscription.soon(s.daysLeft, formatDay(s.until, t.lang));
  return (
    <div className="px-4 pt-3">
      <div
        role="alert"
        className={`rounded-2xl px-3 py-2 text-sm font-medium ${red ? "border border-danger/50 bg-danger/15 font-semibold text-danger" : "bg-warning/15 text-warning"}`}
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
  const t = await getT();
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
      // Владельцу важнее зарплата (ставки, выплаты); «Команда» у него — в «Ещё» (TZ 12д Е1)
      current.role === "OWNER"
        ? { href: "/payroll", label: t.nav.payroll, icon: "wallet" }
        : { href: "/team", label: t.nav.team, icon: "users" },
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

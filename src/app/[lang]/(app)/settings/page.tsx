import Link from "next/link";
import { Suspense } from "react";
import { LangSwitcher } from "@/components/lang-switcher";
import { Card, PageTitle, Skeleton, buttonClass } from "@/components/ui";
import { getT } from "@/i18n/server";
import { getContext } from "@/lib/context";
import { roleLabel } from "@/lib/job-title";
import { canSeeOwnPay } from "@/lib/payroll-data";
import { LogoutButton } from "./logout-button";

export default async function SettingsPage() {
  const t = await getT();
  return (
    <>
      <PageTitle>{t.settings.title}</PageTitle>
      <Suspense fallback={<Skeleton lines={2} />}>
        <Account />
      </Suspense>
      {/* Сверху — то, чем пользуются часто; ниже — то, что нужно раз-два */}
      <div className="flex flex-col gap-2">
        <Suspense fallback={null}>
          <PayrollLink />
          <ServicesLink />
          <FeedbackLink />
        </Suspense>
      </div>
      <div className="flex flex-col gap-2">
        <h2 className="px-1 text-xs font-semibold uppercase tracking-wide text-muted">{t.settings.language}</h2>
        <LangSwitcher />
      </div>
      <div className="flex flex-col gap-2">
        <h2 className="px-1 text-xs font-semibold uppercase tracking-wide text-muted">{t.settings.rarely}</h2>
        <Suspense fallback={null}>
          <InvitationsLink />
        </Suspense>
        <Link href="/settings/password" className={buttonClass("secondary")}>
          {t.settings.changePassword}
        </Link>
        <Link href="/settings/install" className={buttonClass("secondary")}>
          {t.install.title}
        </Link>
        <LogoutButton />
      </div>
    </>
  );
}

/** Приглашения — только тем, кто работает в точках (не админу). */
async function InvitationsLink() {
  const t = await getT();
  const { user } = await getContext();
  if (user.isAdmin) return null;
  return (
    <Link href="/invitations" className={buttonClass("secondary")}>
      {t.settings.invitations}
    </Link>
  );
}

/** Команда — владельцу; «Мои деньги» (или «Мои выплаты», если владелец выключил) — сотруднику. */
async function PayrollLink() {
  const t = await getT();
  const { user, current } = await getContext();
  if (!current) return null;
  if (current.role === "OWNER") {
    // «Зарплата» у владельца в нижнем меню, а «Команда» — здесь (TZ 12д Е1)
    return (
      <Link href="/team" className={buttonClass("secondary")}>
        {t.settings.team}
      </Link>
    );
  }
  // Выключено владельцем — всё равно «Мои выплаты» (только список выплат, TZ 12д Г3)
  const sees = await canSeeOwnPay(current.organizationId, user.id);
  return (
    <Link href="/my-pay" className={buttonClass("secondary")}>
      {sees ? t.settings.myPay : t.settings.myPayouts}
    </Link>
  );
}

/** Жалобы и предложения — всем, кроме админа (он их читает). */
async function FeedbackLink() {
  const t = await getT();
  const { user } = await getContext();
  if (user.isAdmin) return null;
  return (
    <Link href="/feedback" className={buttonClass("secondary")}>
      {t.settings.feedback}
    </Link>
  );
}

/** Личные быстрые кнопки — всем, кто работает в точках. */
async function ServicesLink() {
  const t = await getT();
  const { current } = await getContext();
  if (!current) return null;
  return (
    <Link href="/settings/services" className={buttonClass("secondary")}>
      {t.settings.services}
    </Link>
  );
}

async function Account() {
  const t = await getT();
  const { user, memberships } = await getContext();
  return (
    <Card className="flex flex-col gap-1">
      <div className="font-semibold">{user.name}</div>
      <div className="text-sm text-muted">@{user.login}</div>
      {memberships.length > 0 && (
        <ul className="mt-2 text-sm">
          {memberships.map((m) => (
            <li key={m.organizationId}>
              {m.orgName} — {roleLabel(t, m.role, m.title)}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

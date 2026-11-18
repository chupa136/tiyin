import Link from "next/link";
import { Suspense } from "react";
import { LangSwitcher } from "@/components/lang-switcher";
import { Card, PageTitle, Skeleton, buttonClass } from "@/components/ui";
import { getT } from "@/i18n/server";
import { getContext } from "@/lib/context";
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

/** Зарплата — владельцу; «Мои деньги» — сотруднику, если владелец не выключил. */
async function PayrollLink() {
  const t = await getT();
  const { user, current } = await getContext();
  if (!current) return null;
  if (current.role === "OWNER") {
    return (
      <Link href="/payroll" className={buttonClass("secondary")}>
        {t.settings.payroll}
      </Link>
    );
  }
  if (!(await canSeeOwnPay(current.organizationId, user.id))) return null;
  return (
    <Link href="/my-pay" className={buttonClass("secondary")}>
      {t.settings.myPay}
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
              {m.orgName} — {t.roles[m.role]}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

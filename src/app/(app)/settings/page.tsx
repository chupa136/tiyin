import Link from "next/link";
import { Suspense } from "react";
import { Card, PageTitle, Skeleton, buttonClass } from "@/components/ui";
import { t } from "@/i18n";
import { getContext } from "@/lib/context";
import { LogoutButton } from "./logout-button";

export default function SettingsPage() {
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
        </Suspense>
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
  const { user } = await getContext();
  if (user.isAdmin) return null;
  return (
    <Link href="/invitations" className={buttonClass("secondary")}>
      {t.settings.invitations}
    </Link>
  );
}

/** Зарплата — только владельцу текущей точки. */
async function PayrollLink() {
  const { current } = await getContext();
  if (current?.role !== "OWNER") return null;
  return (
    <Link href="/payroll" className={buttonClass("secondary")}>
      {t.settings.payroll}
    </Link>
  );
}

/** Личные быстрые кнопки — всем, кто работает в точках. */
async function ServicesLink() {
  const { current } = await getContext();
  if (!current) return null;
  return (
    <Link href="/settings/services" className={buttonClass("secondary")}>
      {t.settings.services}
    </Link>
  );
}

async function Account() {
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

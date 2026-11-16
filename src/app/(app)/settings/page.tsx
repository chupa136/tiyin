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
      <div className="flex flex-col gap-2">
        <Link href="/settings/password" className={buttonClass("secondary")}>
          {t.settings.changePassword}
        </Link>
        <Link href="/invitations" className={buttonClass("secondary")}>
          {t.settings.invitations}
        </Link>
        <Link href="/settings/install" className={buttonClass("secondary")}>
          {t.install.title}
        </Link>
        <LogoutButton />
      </div>
    </>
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

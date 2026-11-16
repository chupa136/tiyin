import Link from "next/link";
import { Suspense } from "react";
import { Button, Card, PageTitle, Skeleton, buttonClass } from "@/components/ui";
import { t } from "@/i18n";
import { getContext } from "@/lib/context";
import { logoutAction } from "../actions";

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
        <form action={logoutAction}>
          <Button variant="danger" className="w-full">
            {t.settings.logout}
          </Button>
        </form>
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

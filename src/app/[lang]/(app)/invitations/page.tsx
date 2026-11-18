import { Suspense } from "react";
import { Card, PageTitle, Skeleton } from "@/components/ui";
import { getT } from "@/i18n/server";
import { IncomingInvitations } from "./incoming";

export default async function InvitationsPage() {
  const t = await getT();
  return (
    <>
      <PageTitle>{t.invitations.title}</PageTitle>
      <Suspense fallback={<Skeleton lines={2} />}>
        <IncomingInvitations />
      </Suspense>
      <Card className="text-sm text-muted">{t.team.inviteHint}</Card>
    </>
  );
}

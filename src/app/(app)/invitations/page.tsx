import { Suspense } from "react";
import { Card, PageTitle, Skeleton } from "@/components/ui";
import { t } from "@/i18n";
import { IncomingInvitations } from "./incoming";

export default function InvitationsPage() {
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

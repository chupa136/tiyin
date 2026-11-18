import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Card, Skeleton } from "@/components/ui";
import { getT } from "@/i18n/server";
import { getContext } from "@/lib/context";
import { isManagerial } from "@/lib/permissions";
import { IncomingInvitations } from "./invitations/incoming";

export default function HomePage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <Home />
    </Suspense>
  );
}

async function Home() {
  const t = await getT();
  const { user, current } = await getContext();
  if (current) redirect(isManagerial(current.role) ? "/stats" : "/report/new");
  if (user.isAdmin) redirect("/admin");

  return (
    <>
      <Card>
        <h1 className="text-lg font-semibold">{t.org.noAccessTitle}</h1>
        <p className="mt-1 text-sm text-muted">{t.org.noAccessText}</p>
      </Card>
      <IncomingInvitations />
    </>
  );
}

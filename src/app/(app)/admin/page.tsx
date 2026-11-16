import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Card, PageTitle } from "@/components/ui";
import { t } from "@/i18n";
import { requireUser } from "@/lib/auth";

// Полноценная админка — этап 10.
export default function AdminPage() {
  return (
    <>
      <PageTitle>{t.admin.title}</PageTitle>
      <Suspense fallback={null}>
        <AdminOnly />
      </Suspense>
    </>
  );
}

async function AdminOnly() {
  const user = await requireUser();
  if (!user.isAdmin) redirect("/");
  return <Card className="text-sm text-muted">{t.admin.comingSoon}</Card>;
}

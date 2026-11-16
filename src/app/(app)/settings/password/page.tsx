import { Suspense } from "react";
import { Card, PageTitle } from "@/components/ui";
import { t } from "@/i18n";
import { requireUser } from "@/lib/auth";
import { PasswordForm } from "./password-form";

export default function PasswordPage() {
  return (
    <>
      <PageTitle>{t.password.changeTitle}</PageTitle>
      <Suspense fallback={null}>
        <MustChangeNotice />
      </Suspense>
      <Card>
        <PasswordForm />
      </Card>
    </>
  );
}

async function MustChangeNotice() {
  const user = await requireUser({ allowMustChange: true });
  if (!user.mustChangePassword) return null;
  return <p className="rounded-xl bg-warning/10 px-3 py-2 text-sm text-warning">{t.password.mustChange}</p>;
}

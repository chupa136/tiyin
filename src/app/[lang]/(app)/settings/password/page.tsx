import { Suspense } from "react";
import { Card, PageTitle } from "@/components/ui";
import { getT } from "@/i18n/server";
import { requireUser } from "@/lib/auth";
import { PasswordForm } from "./password-form";

export default async function PasswordPage() {
  const t = await getT();
  return (
    <>
      <PageTitle>{t.password.changeTitle}</PageTitle>
      {/* Форма зависит от того, обязательная ли смена, — поэтому вместе с проверкой пользователя */}
      <Suspense fallback={null}>
        <PasswordBlock />
      </Suspense>
    </>
  );
}

async function PasswordBlock() {
  const t = await getT();
  const user = await requireUser({ allowMustChange: true });
  return (
    <>
      {user.mustChangePassword && (
        <p className="rounded-xl bg-warning/10 px-3 py-2 text-sm text-warning">{t.password.mustChangeShort}</p>
      )}
      <Card>
        <PasswordForm mustChange={user.mustChangePassword} />
      </Card>
    </>
  );
}

import { Button, Card } from "@/components/ui";
import { getT } from "@/i18n/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { roleLabel } from "@/lib/job-title";
import { respondInvitationAction } from "./actions";

/** Входящие приглашения текущего пользователя. Ничего не рендерит, если их нет. */
export async function IncomingInvitations() {
  const t = await getT();
  const user = await requireUser();
  const invitations = await db.invitation.findMany({
    where: { invitedUserId: user.id, status: "PENDING" },
    select: {
      id: true,
      role: true,
      title: true,
      organization: { select: { name: true } },
      invitedBy: { select: { name: true } },
    },
    orderBy: { createdAt: "desc" },
  });
  if (invitations.length === 0) return null;

  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-semibold">{t.invitations.title}</h2>
      {invitations.map((inv) => (
        <Card key={inv.id} className="flex flex-col gap-3">
          <p>{t.invitations.text(inv.organization.name, roleLabel(t, inv.role, inv.title), inv.invitedBy.name)}</p>
          <div className="flex gap-2">
            <form action={respondInvitationAction.bind(null, inv.id, true)} className="flex-1">
              <Button className="w-full">{t.invitations.accept}</Button>
            </form>
            <form action={respondInvitationAction.bind(null, inv.id, false)} className="flex-1">
              <Button variant="secondary" className="w-full">
                {t.invitations.decline}
              </Button>
            </form>
          </div>
        </Card>
      ))}
    </section>
  );
}

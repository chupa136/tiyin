// Сколько непрочитанных уведомлений и последнее из них — для колокольчика и зелёной полосы.
// Телефон спрашивает раз в минуту и при возврате в приложение (src/lib/notify-store.ts).
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const [count, latest] = await Promise.all([
    db.notificationRecipient.count({ where: { userId: user.id, readAt: null } }),
    db.notificationRecipient.findFirst({
      where: { userId: user.id, readAt: null },
      orderBy: { notification: { createdAt: "desc" } },
      select: { notification: { select: { id: true, title: true } } },
    }),
  ]);
  return NextResponse.json(
    { count, latest: latest?.notification ?? null },
    { headers: { "Cache-Control": "no-store" } },
  );
}

// «Отпечаток» отчётов для живого обновления списка (TZ 12д Б1): телефон/компьютер спрашивает раз в 15 с,
// изменился — страница сама подтягивает новое. ?org= — точка (руководство точки), без него — все (админ).
import { NextResponse, type NextRequest } from "next/server";
import { reportsStamp } from "@/lib/admin";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const org = req.nextUrl.searchParams.get("org");
  if (!org) {
    if (!user.isAdmin) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  } else if (!user.isAdmin) {
    const m = await db.membership.findUnique({
      where: { userId_organizationId: { userId: user.id, organizationId: org } },
      select: { active: true },
    });
    if (!m?.active) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  return NextResponse.json({ stamp: await reportsStamp(org ?? undefined) }, { headers: { "Cache-Control": "no-store" } });
}

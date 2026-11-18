// «Отпечаток» отчётов для живого обновления списка (TZ 12д Б1): телефон/компьютер спрашивает раз в 15 с,
// изменился — страница сама подтягивает новое. ?org= — точка (руководство точки), без него — все (админ).
import { NextResponse, type NextRequest } from "next/server";
import { reportsStamp } from "@/lib/admin";
import { getCurrentUser } from "@/lib/auth";
import { canViewOrg } from "@/lib/permissions";
import { loadActor } from "@/lib/reports";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const org = req.nextUrl.searchParams.get("org");
  if (!org) {
    if (!user.isAdmin) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  } else if (!user.isAdmin) {
    if (user.mustChangePassword) return NextResponse.json({ error: "must_change_password" }, { status: 403 });
    if (!canViewOrg(await loadActor(user.id, user.isAdmin), org)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  return NextResponse.json({ stamp: await reportsStamp(org ?? undefined) }, { headers: { "Cache-Control": "no-store" } });
}

// Счётчики в меню админки (TZ 12е Ж11): компьютер спрашивает раз в 20 с, как колокольчик у сотрудников.
import { NextResponse } from "next/server";
import { adminCounts } from "@/lib/admin";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!user.isAdmin) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  return NextResponse.json(await adminCounts(), { headers: { "Cache-Control": "no-store" } });
}

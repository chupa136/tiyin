// Непрочитанные уведомления и выплаты, ждущие ответа, — для колокольчика и зелёных полос.
// Телефон спрашивает раз в 20 с и при возврате в приложение (src/lib/notify-store.ts).
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { loadUnread } from "@/lib/notifications";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json(await loadUnread(user.id), { headers: { "Cache-Control": "no-store" } });
}

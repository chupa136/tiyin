// Создание отчёта. Идемпотентно по id (UUID с телефона) — этим же эндпоинтом
// позже будет пользоваться офлайн-очередь (TZ 5, 8).
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { AccessError, InputError, createReport, createReportSchema, loadActor } from "@/lib/reports";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (user.mustChangePassword) return NextResponse.json({ error: "must_change_password" }, { status: 403 });

  // Отчёт — несколько полей; больше 64 КБ не бывает (защита памяти; главный лимит — в Caddy)
  if (Number(request.headers.get("content-length") ?? 0) > 64 * 1024) {
    return NextResponse.json({ error: "too_large" }, { status: 413 });
  }
  const body = await request.json().catch(() => null);
  const parsed = createReportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid", issues: parsed.error.issues }, { status: 400 });
  }

  try {
    const actor = await loadActor(user.id, user.isAdmin);
    const { report, created } = await createReport(actor, parsed.data);
    return NextResponse.json(
      { id: report.id, duplicateOfId: report.duplicateOfId, isLate: report.isLate },
      { status: created ? 201 : 200 },
    );
  } catch (e) {
    if (e instanceof AccessError) return NextResponse.json({ error: "forbidden" }, { status: 403 });
    if (e instanceof InputError) return NextResponse.json({ error: "invalid" }, { status: 400 });
    throw e;
  }
}

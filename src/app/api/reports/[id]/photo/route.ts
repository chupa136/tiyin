// Загрузка фото чека к отчёту. Отдельно от создания отчёта: отчёт уходит, даже если фото не загрузилось.
import { NextResponse } from "next/server";
import { PHOTO_MAX_BYTES } from "@/config/app";
import { getCurrentUser } from "@/lib/auth";
import { AccessError, InputError, attachPhoto, loadActor } from "@/lib/reports";

const UUID_RE = /^[0-9a-f-]{36}$/i;

export async function POST(request: Request, { params }: RouteContext<"/api/reports/[id]/photo">) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (user.mustChangePassword) return NextResponse.json({ error: "must_change_password" }, { status: 403 });

  const { id } = await params;
  if (!UUID_RE.test(id)) return NextResponse.json({ error: "not_found" }, { status: 404 });

  // Огромное тело не читаем в память (защита от «положить сервер»); главный лимит — в Caddy (request_body)
  if (Number(request.headers.get("content-length") ?? 0) > PHOTO_MAX_BYTES + 64 * 1024) {
    return NextResponse.json({ error: "too_large" }, { status: 413 });
  }
  const form = await request.formData().catch(() => null);
  const file = form?.get("photo");
  if (!(file instanceof File)) return NextResponse.json({ error: "invalid" }, { status: 400 });
  if (file.size > PHOTO_MAX_BYTES) return NextResponse.json({ error: "too_large" }, { status: 413 });

  try {
    const actor = await loadActor(user.id, user.isAdmin);
    await attachPhoto(actor, id, new Uint8Array(await file.arrayBuffer()));
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof AccessError) return NextResponse.json({ error: "forbidden" }, { status: 403 });
    if (e instanceof InputError) return NextResponse.json({ error: "invalid" }, { status: 400 });
    throw e;
  }
}

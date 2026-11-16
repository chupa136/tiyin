// Отдаёт фото чека только тем, кто может видеть сам отчёт.
import { getCurrentUser } from "@/lib/auth";
import { dbDateToDay } from "@/lib/dates";
import { db } from "@/lib/db";
import { canViewReport } from "@/lib/permissions";
import { readPhoto } from "@/lib/photos";
import { loadActor } from "@/lib/reports";

const UUID_RE = /^[0-9a-f-]{36}$/i;
const notFound = () => new Response("Not found", { status: 404 });

export async function GET(_request: Request, { params }: RouteContext<"/api/photos/[reportId]">) {
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const { reportId } = await params;
  if (!UUID_RE.test(reportId)) return notFound();

  const report = await db.report.findUnique({ where: { id: reportId } });
  if (!report?.photoPath || report.photoDeletedAt) return notFound();

  const actor = await loadActor(user.id, user.isAdmin);
  const visible = canViewReport(actor, {
    organizationId: report.organizationId,
    masterId: report.masterId,
    createdById: report.createdById,
    businessDay: dbDateToDay(report.businessDate),
    deleted: report.deletedAt !== null,
  });
  // 404, а не 403: не подсказываем, что такой отчёт существует.
  if (!visible) return notFound();

  const bytes = await readPhoto(report.photoPath);
  if (!bytes) return notFound();

  return new Response(new Uint8Array(bytes), {
    headers: {
      "content-type": "image/jpeg",
      "cache-control": "private, no-cache",
      "x-content-type-options": "nosniff",
    },
  });
}

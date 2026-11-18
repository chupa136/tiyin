import { Suspense } from "react";
import { ReportDetail } from "@/components/report-detail";
import { Skeleton } from "@/components/ui";
import { requireAdmin } from "@/lib/admin";

// Карточка любого отчёта для админа: фото, вся история, правка/удаление/восстановление/«не дубль».
export default function AdminReportPage({ params }: PageProps<"/[lang]/admin/reports/[id]">) {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <Suspense fallback={<Skeleton lines={5} />}>
        <Report params={params} />
      </Suspense>
    </div>
  );
}

async function Report({ params }: { params: PageProps<"/[lang]/admin/reports/[id]">["params"] }) {
  const user = await requireAdmin();
  const { id } = await params;
  // Админ не состоит в точках — права даёт isAdmin
  const actor = { userId: user.id, isAdmin: true, memberships: [] };
  return <ReportDetail id={id} actor={actor} backHref={(day) => `/admin/reports?day=${day}`} />;
}

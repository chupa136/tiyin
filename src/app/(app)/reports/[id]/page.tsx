import { Suspense } from "react";
import { ReportDetail } from "@/components/report-detail";
import { Skeleton } from "@/components/ui";
import { getContext } from "@/lib/context";

export default function ReportPage({ params }: PageProps<"/reports/[id]">) {
  return (
    <Suspense fallback={<Skeleton lines={4} />}>
      <Report params={params} />
    </Suspense>
  );
}

async function Report({ params }: { params: PageProps<"/reports/[id]">["params"] }) {
  const { id } = await params;
  const { actor } = await getContext();
  return <ReportDetail id={id} actor={actor} />;
}

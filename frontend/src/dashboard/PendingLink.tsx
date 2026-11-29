import { ChevronRight } from "lucide-react";
import { Link } from "react-router";

import { routes } from "@/app/routes";
import type { PendingDividends } from "@/mirae/usePendingDividends";

export function PendingLink({ pending }: { pending: PendingDividends }) {
  if (pending.isError) {
    return (
      <p className="rounded-xl border p-4 text-sm text-muted-foreground">미래에셋 확인 대기를 불러오지 못했습니다.</p>
    );
  }
  const count = pending.items.length;
  if (pending.isLoading || count === 0) {
    return null;
  }
  return (
    <Link
      to={routes.input}
      className="flex items-center justify-between gap-2 rounded-xl border p-4 text-sm font-medium hover:bg-muted"
    >
      {`미래에셋 확인 대기 ${String(count)}건`}
      <ChevronRight aria-hidden className="size-4 text-muted-foreground" />
    </Link>
  );
}

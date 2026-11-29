import { LoaderCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { ManualSync } from "@/sync/useManualSync";
import { formatSeoulDateTime } from "@/time/seoul";

export function SyncButton({ online, sync }: { online: boolean; sync: ManualSync }) {
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={!online || sync.running}
      aria-busy={sync.running}
      onClick={() => {
        sync.start();
      }}
    >
      {sync.running && <LoaderCircle aria-hidden className="animate-spin" />}
      지금 동기화
    </Button>
  );
}

export function SyncBar({
  lastSucceededAt,
  online,
  sync,
}: {
  lastSucceededAt: string | null | undefined;
  online: boolean;
  sync: ManualSync;
}) {
  const lastSync = lastSucceededAt == null ? "없음" : formatSeoulDateTime(new Date(lastSucceededAt));
  return (
    <section aria-label="동기화" className="flex flex-wrap items-center gap-2 text-sm">
      <p className="mr-auto text-muted-foreground">{`마지막 동기화 ${lastSync}`}</p>
      {!online && <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium">오프라인</span>}
      <SyncButton online={online} sync={sync} />
    </section>
  );
}

import { kindLabel } from "@/accounts/kindLabel";
import { formatKrw } from "@/format/money";
import { pick, useAmountMode } from "@/settings/amountMode";
import type { ManualSync } from "@/sync/useManualSync";

import type { EarlyMonthPending } from "./derive";
import { SyncButton } from "./SyncBar";

const TITLE = "이번 달 아직 안 들어온 배당";

export function EarlyMonthNotice({
  pending,
  online,
  sync,
}: {
  pending: EarlyMonthPending;
  online: boolean;
  sync: ManualSync;
}) {
  const [mode] = useAmountMode();
  const hasBrokerage = pending.byKind.some(({ kind }) => kind === "BROKERAGE");
  return (
    <section aria-label={TITLE} className="flex flex-col gap-2 rounded-xl border p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-medium">{TITLE}</h2>
        <p className="flex items-baseline gap-2">
          <span className="text-lg font-semibold tabular-nums">{formatKrw(pick(pending.total, mode))}</span>
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">추정</span>
        </p>
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
        {pending.byKind.map(({ kind, amount }) => (
          <li key={kind} className="tabular-nums">{`${kindLabel(kind)} ${formatKrw(pick(amount, mode))}`}</li>
        ))}
      </ul>
      {hasBrokerage && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <p className="mr-auto">
            토스는 새벽에만 자동으로 가져옵니다. 오늘 들어온 배당은 &apos;지금 동기화&apos;를 눌러 주세요.
          </p>
          <SyncButton online={online} sync={sync} />
        </div>
      )}
    </section>
  );
}

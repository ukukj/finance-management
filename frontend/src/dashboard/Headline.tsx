import type { components } from "@/api/schema.gen";
import { formatKrw } from "@/format/money";
import { pick, useAmountMode } from "@/settings/amountMode";

import { AmountModeToggle } from "./AmountModeToggle";

type Schemas = components["schemas"];

function EstimatedChip() {
  return <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">추정</span>;
}

function Figure({ label, amount, estimated = false }: { label: string; amount: number; estimated?: boolean }) {
  return (
    <div role="group" aria-label={label} className="surface flex flex-col gap-1 p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className="text-lg font-semibold tabular-nums">{formatKrw(amount)}</span>
        {estimated && <EstimatedChip />}
      </p>
    </div>
  );
}

function progressRatio(received: number, yearTotal: number): number {
  return yearTotal > 0 ? Math.min(1, received / yearTotal) : 0;
}

export function Headline({ headline }: { headline: Schemas["Headline"] }) {
  const [mode] = useAmountMode();
  const received = pick(headline.received, mode);
  const yearTotal = pick(headline.yearTotalExpected, mode);
  const percent = Math.round(progressRatio(received, yearTotal) * 100);
  return (
    <section aria-label="올해 배당" className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 px-1 pt-2 pb-1">
        <div className="flex items-start justify-between gap-3">
          <div role="group" aria-label="올해 받은 배당" className="flex flex-col gap-1">
            <p className="text-sm text-muted-foreground">올해 받은 배당</p>
            <p className="text-aurora text-4xl font-bold tracking-tight tabular-nums">{formatKrw(received)}</p>
          </div>
          <AmountModeToggle />
        </div>
        <div className="flex flex-col gap-1.5">
          <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-linear-to-r from-account-brokerage via-account-isa to-account-pension"
              style={{ width: `${String(percent)}%` }}
            />
          </div>
          <p className="text-xs text-primary tabular-nums">{`올해 총합 예상의 ${String(percent)}%`}</p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Figure label="다음 달 예상" amount={pick(headline.nextMonthExpected, mode)} estimated />
        <Figure label="올해 총합 예상" amount={yearTotal} estimated />
        <Figure label="쓸 수 있는 돈" amount={pick(headline.receivedSpendable, mode)} />
        <Figure label="묶인 돈" amount={pick(headline.receivedLocked, mode)} />
      </div>
    </section>
  );
}

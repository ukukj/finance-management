import type { components } from "@/api/schema.gen";
import { formatKrw } from "@/format/money";
import { pick, useAmountMode } from "@/settings/amountMode";

import { AmountModeToggle } from "./AmountModeToggle";

type Schemas = components["schemas"];

function Figure({ label, amount, estimated = false }: { label: string; amount: number; estimated?: boolean }) {
  return (
    <div role="group" aria-label={label} className="flex flex-col gap-1 rounded-xl border bg-card p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="flex items-baseline gap-2">
        <span className="text-2xl font-semibold tabular-nums">{formatKrw(amount)}</span>
        {estimated && <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">추정</span>}
      </p>
    </div>
  );
}

export function Headline({ headline }: { headline: Schemas["Headline"] }) {
  const [mode] = useAmountMode();
  return (
    <section aria-label="올해 배당" className="flex flex-col gap-3">
      <div className="flex justify-end">
        <AmountModeToggle />
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Figure label="올해 받은 배당" amount={pick(headline.received, mode)} />
        <Figure label="다음 달 예상" amount={pick(headline.nextMonthExpected, mode)} estimated />
        <Figure label="올해 총합 예상" amount={pick(headline.yearTotalExpected, mode)} estimated />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Figure label="쓸 수 있는 돈" amount={pick(headline.receivedSpendable, mode)} />
        <Figure label="묶인 돈" amount={pick(headline.receivedLocked, mode)} />
      </div>
    </section>
  );
}

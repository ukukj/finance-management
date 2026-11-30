import { type ReactNode, useId } from "react";
import { Link } from "react-router";

import { kindLabel } from "@/accounts/kindLabel";
import type { components } from "@/api/schema.gen";
import { accountsLink } from "@/app/routes";
import { formatKrw, formatPerShare } from "@/format/money";
import { cn } from "@/lib/utils";
import { type AmountMode, pick, useAmountMode } from "@/settings/amountMode";

type Schemas = components["schemas"];
type HoldingRow = Schemas["HoldingRow"];

const TITLE = "종목";
const NONE = "없음";
const COLUMNS = "md:grid-cols-[minmax(0,2fr)_4rem_minmax(0,1.6fr)_7rem_4.5rem_7rem]";

const kindDots: Record<HoldingRow["accountKind"], string> = {
  BROKERAGE: "bg-account-brokerage",
  ISA: "bg-account-isa",
  PENSION_SAVINGS: "bg-account-pension",
};

const sourceLabels: Record<NonNullable<HoldingRow["profileSource"]>, string> = {
  AUTO: "자동 추정",
  MANUAL: "수동 입력",
};

function lastPaid(holding: HoldingRow, mode: AmountMode): string {
  if (holding.lastPaidDate == null || holding.lastPaid == null) {
    return NONE;
  }
  return `${holding.lastPaidDate} ${formatKrw(pick(holding.lastPaid, mode))}`;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <p className="flex justify-between gap-3 md:block">
      <span className="text-muted-foreground md:sr-only">{label}</span>
      <span className="tabular-nums">{children}</span>
    </p>
  );
}

function ProfileSource({ holding }: { holding: HoldingRow }) {
  if (holding.needsDividendInfo) {
    return (
      <Link
        to={accountsLink(holding.accountId, holding.symbol)}
        className="font-medium text-primary underline underline-offset-4"
      >
        배당 정보 필요
      </Link>
    );
  }
  return (
    <span className="text-muted-foreground">
      {holding.profileSource == null ? null : sourceLabels[holding.profileSource]}
    </span>
  );
}

function HoldingItem({ holding, mode }: { holding: HoldingRow; mode: AmountMode }) {
  const nameId = useId();
  const kindId = useId();
  return (
    <li
      aria-labelledby={`${nameId} ${kindId}`}
      className={cn("grid gap-1.5 border-b py-3 text-sm last:border-b-0", "md:items-center md:gap-3 md:px-2", COLUMNS)}
    >
      <p className="flex items-baseline gap-2">
        <span aria-hidden className={cn("size-2 shrink-0 self-center rounded-full", kindDots[holding.accountKind])} />
        <span id={nameId} className="font-medium">
          {holding.name}
        </span>
        <span className="text-xs text-muted-foreground">{holding.symbol}</span>
      </p>
      <Field label="계좌">
        <span id={kindId}>{kindLabel(holding.accountKind)}</span>
      </Field>
      <Field label="최근 지급">{lastPaid(holding, mode)}</Field>
      <Field label="추정 주당 배당">
        {holding.perShare == null ? NONE : formatPerShare(holding.perShare, holding.currency)}
      </Field>
      <Field label="다음 지급">{holding.nextPayMonth == null ? NONE : `${String(holding.nextPayMonth)}월`}</Field>
      <ProfileSource holding={holding} />
    </li>
  );
}

export function HoldingList({ holdings }: { holdings: HoldingRow[] }) {
  const [mode] = useAmountMode();
  return (
    <section aria-label={TITLE} className="surface flex flex-col gap-2 p-4">
      <h2 className="text-sm font-medium">{TITLE}</h2>
      <div aria-hidden className={cn("hidden gap-3 border-b px-2 pb-2 text-xs text-muted-foreground md:grid", COLUMNS)}>
        <span>종목명</span>
        <span>계좌</span>
        <span>최근 지급</span>
        <span>추정 주당 배당</span>
        <span>다음 지급</span>
        <span>배당 정보</span>
      </div>
      <ul className="flex flex-col">
        {holdings.map((holding) => (
          <HoldingItem key={`${String(holding.accountId)}-${holding.symbol}`} holding={holding} mode={mode} />
        ))}
      </ul>
    </section>
  );
}

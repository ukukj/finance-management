import { kindLabel } from "@/accounts/kindLabel";
import type { components } from "@/api/schema.gen";
import { formatKrw } from "@/format/money";
import { cn } from "@/lib/utils";
import { type AmountMode, pick } from "@/settings/amountMode";

import { accountKinds, kindColors } from "./kindColors";

type Schemas = components["schemas"];
type AccountKind = Schemas["MonthSegment"]["accountKind"];
type MonthItem = Schemas["MonthItem"];

function sum(amounts: Schemas["KrwPair"][], mode: AmountMode): number {
  return amounts.reduce((total, amount) => total + pick(amount, mode), 0);
}

function isMiraeKind(kind: AccountKind): boolean {
  return kind !== "BROKERAGE";
}

function shortDate(date: string): string {
  const [, mm, dd] = date.split("-");
  return `${mm ?? ""}/${dd ?? ""}`;
}

function itemWhen(item: MonthItem, month: number, today: string): string {
  if (item.paidDate != null) {
    return shortDate(item.paidDate);
  }
  const waiting = isMiraeKind(item.accountKind);
  if (item.scheduledPayDate != null) {
    return waiting && item.scheduledPayDate <= today ? "확인 대기" : `${shortDate(item.scheduledPayDate)} 예정`;
  }
  return waiting && month <= Number(today.slice(5, 7)) ? "확인 대기" : "추정";
}

function Chip({ children }: { children: string }) {
  return (
    <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-normal text-muted-foreground">{children}</span>
  );
}

function KindDot({ kind, estimated }: { kind: AccountKind; estimated: boolean }) {
  const colors = kindColors[kind];
  return (
    <span
      aria-hidden
      className={cn(
        "size-2.5 shrink-0 rounded-sm",
        estimated ? cn("border-[1.5px] border-dashed", colors.border) : colors.swatch,
      )}
    />
  );
}

function summary(received: number, estimated: number): string | null {
  if (received > 0 && estimated > 0) {
    return `받음 ${formatKrw(received)} · 추정 ${formatKrw(estimated)} 더 들어올 예정`;
  }
  return null;
}

function KindGroup({
  kind,
  items,
  month,
  today,
  mode,
}: {
  kind: AccountKind;
  items: MonthItem[];
  month: number;
  today: string;
  mode: AmountMode;
}) {
  const estimated = items.every((item) => !item.actual);
  const label = kindLabel(kind);
  return (
    <li aria-label={label} className="flex flex-col gap-1.5 py-2.5 not-first:border-t">
      <p className="flex items-center gap-2 text-sm font-semibold tabular-nums">
        <KindDot kind={kind} estimated={estimated} />
        <span className="mr-auto">{label}</span>
        <span>
          {formatKrw(
            sum(
              items.map((item) => item.amount),
              mode,
            ),
          )}
        </span>
        {estimated && <Chip>추정</Chip>}
      </p>
      <ul className="flex flex-col gap-1 pl-4.5">
        {items.map((item) => {
          const name = item.name ?? item.symbol ?? "종목 정보 없음";
          const when = itemWhen(item, month, today);
          const amount = formatKrw(pick(item.amount, mode));
          return (
            <li
              key={`${String(item.accountId)}-${item.symbol ?? ""}-${item.paidDate ?? "expected"}`}
              aria-label={`${name} ${when} ${amount}`}
              className="flex items-baseline gap-2 text-xs text-muted-foreground tabular-nums"
            >
              <span className="mr-auto min-w-0 truncate text-foreground/85">{name}</span>
              <span className="shrink-0">{when}</span>
              <span className="shrink-0 text-foreground">{amount}</span>
            </li>
          );
        })}
      </ul>
    </li>
  );
}

export function MonthDetail({
  id,
  bar,
  today,
  mode,
}: {
  id: string;
  bar: Schemas["MonthBar"];
  today: string;
  mode: AmountMode;
}) {
  const received = sum(
    bar.segments.filter((segment) => segment.actual).map((segment) => segment.amount),
    mode,
  );
  const estimated = sum(
    bar.segments.filter((segment) => !segment.actual).map((segment) => segment.amount),
    mode,
  );
  const groups = accountKinds
    .map((kind) => ({ kind, items: bar.items.filter((item) => item.accountKind === kind) }))
    .filter((group) => group.items.length > 0);
  const title = `${String(bar.month)}월`;
  const line = summary(received, estimated);
  return (
    <section id={id} aria-label={`${title} 배당 내역`} className="flex flex-col gap-2 border-t pt-3">
      <p className="flex items-baseline gap-2">
        <span className="mr-auto text-base font-semibold">{title}</span>
        {groups.length > 0 && (
          <>
            {received === 0 && <Chip>추정</Chip>}
            <span className="text-lg font-bold tabular-nums">{formatKrw(received > 0 ? received : estimated)}</span>
          </>
        )}
      </p>
      {line !== null && <p className="text-right text-xs text-muted-foreground tabular-nums">{line}</p>}
      {groups.length === 0 ? (
        <p className="text-sm text-muted-foreground">이 달 배당이 없습니다.</p>
      ) : (
        <ul className="flex flex-col">
          {groups.map((group) => (
            <KindGroup
              key={group.kind}
              kind={group.kind}
              items={group.items}
              month={bar.month}
              today={today}
              mode={mode}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

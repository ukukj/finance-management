import { type ReactNode, useId, useState } from "react";

import { kindLabel } from "@/accounts/kindLabel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { koreanUnitPreview } from "@/format/koreanUnit";
import { formatKrw } from "@/format/money";

import { describedBy, FieldError, FieldPreview } from "./FieldError";
import type { HoldingLookup } from "./holdingLookup";
import { isInMonth, monthNumber, prefillDate } from "./prefillDate";
import type { PendingDividend, PendingDividends } from "./usePendingDividends";
import { useLedgerWrites } from "./useLedgerWrites";
import { pendingKey, type SavedPending, type SavedPendings } from "./useSavedPendings";

const TITLE = "미래에셋 확인 대기";

interface Draft {
  date: string;
  amount: string;
}

interface Failure {
  message: string | null;
  fields: Record<string, string>;
}

function itemKey(item: PendingDividend): string {
  return pendingKey(item.accountId, item.symbol, item.month);
}

function byMonthThenAccount(a: PendingDividend, b: PendingDividend): number {
  return a.month.localeCompare(b.month) || a.accountId - b.accountId || a.symbol.localeCompare(b.symbol);
}

function monthGroups(items: readonly PendingDividend[]): [string, PendingDividend[]][] {
  const groups = new Map<string, PendingDividend[]>();
  for (const item of items) {
    groups.set(item.month, [...(groups.get(item.month) ?? []), item]);
  }
  return [...groups];
}

function monthTitle(month: string): string {
  return `${month.slice(0, 4)}년 ${String(monthNumber(month))}월`;
}

function savedText(saved: SavedPending): string {
  return `✓ ${saved.date.slice(5, 7)}/${saved.date.slice(8, 10)} ${formatKrw(saved.amount)} 저장됨`;
}

interface PendingRowProps {
  item: PendingDividend;
  name: string;
  draft: Draft;
  saved: SavedPending | undefined;
  failure: Failure | undefined;
  disabled: boolean;
  onDraftChange: (draft: Draft) => void;
  onConfirm: () => void;
}

function PendingRow({ item, name, draft, saved, failure, disabled, onDraftChange, onConfirm }: PendingRowProps) {
  const dateErrorId = useId();
  const amountErrorId = useId();
  const dateError = failure?.fields.date;
  const amountError = failure?.fields.amount;
  return (
    <li aria-label={`${kindLabel(item.accountKind)} ${name}`} className="flex flex-col gap-2 surface p-3 text-sm">
      <p className="flex flex-wrap items-baseline gap-x-2">
        <span className="font-medium">{name}</span>
        <span className="text-muted-foreground">{kindLabel(item.accountKind)}</span>
        <span className="ml-auto text-muted-foreground tabular-nums">{`예상 ${formatKrw(item.expectedKrw)}`}</span>
      </p>
      {saved === undefined ? (
        <div className="flex flex-wrap items-start gap-2">
          <div className="flex flex-col gap-1">
            <Input
              type="date"
              aria-label="날짜"
              className="w-40"
              value={draft.date}
              onChange={(event) => {
                onDraftChange({ ...draft, date: event.target.value });
              }}
              {...describedBy(dateErrorId, dateError)}
            />
            <FieldError id={dateErrorId} message={dateError} />
          </div>
          <div className="flex flex-col gap-1">
            <Input
              type="number"
              inputMode="numeric"
              aria-label="금액"
              className="w-36"
              value={draft.amount}
              onChange={(event) => {
                onDraftChange({ ...draft, amount: event.target.value });
              }}
              {...describedBy(amountErrorId, amountError)}
            />
            <FieldPreview text={koreanUnitPreview(draft.amount, "원")} />
            <FieldError id={amountErrorId} message={amountError} />
          </div>
          <Button disabled={disabled} onClick={onConfirm}>
            입금됨
          </Button>
        </div>
      ) : (
        <p className="font-medium text-primary tabular-nums">{savedText(saved)}</p>
      )}
      {saved === undefined && failure?.message != null && (
        <p role="alert" className="text-destructive">
          {failure.message}
        </p>
      )}
    </li>
  );
}

function MonthGroup({ month, children }: { month: string; children: ReactNode }) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <h3 id={headingId} className="text-xs font-medium text-muted-foreground">
        {monthTitle(month)}
      </h3>
      <ul className="flex flex-col gap-2">{children}</ul>
    </section>
  );
}

export interface PendingListProps {
  pending: PendingDividends;
  holdings: HoldingLookup;
  saved: SavedPendings;
  today: string;
  online: boolean;
}

export function PendingList({ pending, holdings, saved, today, online }: PendingListProps) {
  const titleId = useId();
  const writes = useLedgerWrites();
  const [drafts, setDrafts] = useState<Record<string, Draft | undefined>>({});
  const [failures, setFailures] = useState<Record<string, Failure | undefined>>({});
  const [busy, setBusy] = useState(false);

  const remaining = pending.items.filter((item) => saved.byKey[itemKey(item)] === undefined).sort(byMonthThenAccount);
  const savedItems = Object.values(saved.byKey).flatMap((entry) => (entry === undefined ? [] : [entry.item]));
  const groups = monthGroups([...remaining, ...savedItems].sort(byMonthThenAccount));
  const nameOf = (item: PendingDividend) => holdings(item.accountId, item.symbol)?.name ?? item.symbol;

  function draftOf(item: PendingDividend): Draft {
    return (
      drafts[itemKey(item)] ?? {
        date:
          item.payDate != null && item.payDate <= today
            ? item.payDate
            : prefillDate(item.month, holdings(item.accountId, item.symbol)?.lastPaidDate ?? null, today),
        amount: String(item.expectedKrw),
      }
    );
  }

  async function saveOne(item: PendingDividend): Promise<boolean> {
    const key = itemKey(item);
    const draft = draftOf(item);
    if (!isInMonth(draft.date, item.month)) {
      const message = `${String(monthNumber(item.month))}월 안의 날짜만 넣을 수 있습니다.`;
      setFailures((previous) => ({ ...previous, [key]: { message: null, fields: { date: message } } }));
      return false;
    }
    const amount = Number(draft.amount);
    const result = await writes.saveDividend(item.accountId, { symbol: item.symbol, date: draft.date, amount });
    if (!result.ok) {
      setFailures((previous) => ({ ...previous, [key]: { message: result.message, fields: result.fields } }));
      return false;
    }
    setFailures((previous) => ({ ...previous, [key]: undefined }));
    saved.markSaved({ item, date: draft.date, amount });
    return true;
  }

  async function confirm(items: readonly PendingDividend[]) {
    setBusy(true);
    const savedAccountIds = new Set<number>();
    try {
      for (const item of items) {
        if (await saveOne(item)) {
          savedAccountIds.add(item.accountId);
        }
      }
    } finally {
      setBusy(false);
    }
    if (savedAccountIds.size > 0) {
      writes.refresh([...savedAccountIds], ["dividend"]);
    }
  }

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 id={titleId} className="text-sm font-medium">
          {TITLE}
        </h2>
        {remaining.length > 0 && (
          <Button
            variant="outline"
            size="sm"
            disabled={!online || busy}
            onClick={() => {
              void confirm(remaining);
            }}
          >
            모두 입금됨
          </Button>
        )}
      </div>
      {pending.isError && <p className="text-sm text-muted-foreground">미래에셋 확인 대기를 불러오지 못했습니다.</p>}
      {!pending.isError && groups.length === 0 && (
        <p className="text-sm text-muted-foreground">{pending.isLoading ? "불러오는 중" : "확인할 입금이 없습니다."}</p>
      )}
      {groups.map(([month, items]) => (
        <MonthGroup key={month} month={month}>
          {items.map((item) => {
            const key = itemKey(item);
            return (
              <PendingRow
                key={key}
                item={item}
                name={nameOf(item)}
                draft={draftOf(item)}
                saved={saved.byKey[key]}
                failure={failures[key]}
                disabled={!online || busy}
                onDraftChange={(draft) => {
                  setDrafts((previous) => ({ ...previous, [key]: draft }));
                }}
                onConfirm={() => {
                  void confirm([item]);
                }}
              />
            );
          })}
        </MonthGroup>
      ))}
    </section>
  );
}

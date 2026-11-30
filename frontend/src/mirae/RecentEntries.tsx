import { keepPreviousData, useQueries, useQueryClient } from "@tanstack/react-query";
import { useId, useState } from "react";
import { Link } from "react-router";

import { holdingsQuery } from "@/accounts/holdingsQuery";
import { kindLabel } from "@/accounts/kindLabel";
import { useApi } from "@/api/ApiContext";
import { dataOrThrow } from "@/api/client";
import { queryKeys } from "@/api/queryKeys";
import type { components } from "@/api/schema.gen";
import { accountsLink } from "@/app/routes";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatKrw, formatPerShare } from "@/format/money";

import type { HoldingLookup } from "./holdingLookup";
import type { MiraeAccount } from "./usePendingDividends";
import { useLedgerWrites } from "./useLedgerWrites";

type Schemas = components["schemas"];

const TITLE = "최근 기록";
const PAGE_SIZE = 20;
const MAX_LIMIT = 200;

type Entry = Schemas["ManualLedgerEntryView"] & { accountId: number; accountKind: MiraeAccount["kind"] };

interface ProfileNotice {
  accountId: number;
  symbol: string;
  text: string;
}

function newestFirst(a: Entry, b: Entry): number {
  return b.date.localeCompare(a.date) || b.id - a.id;
}

function hasFailed(query: { isError: boolean; failureCount: number }): boolean {
  return query.isError || query.failureCount > 0;
}

function entryWhat(entry: Entry, holdings: HoldingLookup): string {
  if (entry.type === "DEPOSIT") {
    return "납입";
  }
  const symbol = entry.symbol ?? "";
  return `배당 ${holdings(entry.accountId, symbol)?.name ?? symbol}`;
}

function entryText(entry: Entry, holdings: HoldingLookup): string {
  return `${entry.date} ${kindLabel(entry.accountKind)} ${entryWhat(entry, holdings)} ${formatKrw(entry.amount)}`;
}

function profileNoticeText(holding: Schemas["HoldingView"]): string | null {
  if (holding.profile == null) {
    return null;
  }
  const perShare = formatPerShare(holding.profile.perShare, holding.profile.currency);
  const months = `${holding.profile.payMonths.join("·")}월`;
  return `${holding.name}의 지금 주당 분배금은 ${perShare}, 지급 월은 ${months}입니다. 지운 기록 때문에 달라졌다면 고쳐 주세요.`;
}

export function RecentEntries({
  accounts,
  holdings,
  online,
  onDividendDeleted,
}: {
  accounts: readonly MiraeAccount[];
  holdings: HoldingLookup;
  online: boolean;
  onDividendDeleted: (accountId: number, symbol: string, date: string) => void;
}) {
  const api = useApi();
  const queryClient = useQueryClient();
  const writes = useLedgerWrites();
  const titleId = useId();
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [target, setTarget] = useState<Entry | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [notice, setNotice] = useState<ProfileNotice | null>(null);
  const results = useQueries({
    queries: accounts.map((account) => ({
      queryKey: queryKeys.ledgerEntriesUpTo(account.id, limit),
      queryFn: async ({ signal }: { signal: AbortSignal }) =>
        dataOrThrow(
          await api.GET("/api/accounts/{id}/ledger-entries", {
            params: { path: { id: account.id }, query: { limit } },
            signal,
          }),
        ),
      placeholderData: keepPreviousData,
    })),
  });
  const merged = accounts
    .flatMap((account, index) =>
      (results[index]?.data ?? []).map((entry) => ({ ...entry, accountId: account.id, accountKind: account.kind })),
    )
    .sort(newestFirst);
  const shown = merged.slice(0, limit);
  const hasMore =
    limit < MAX_LIMIT && (merged.length > limit || results.some((result) => (result.data?.length ?? 0) >= limit));

  async function noticeFor(entry: Entry): Promise<ProfileNotice | null> {
    if (entry.type !== "DIVIDEND" || entry.symbol == null) {
      return null;
    }
    const symbol = entry.symbol;
    const current = await queryClient.query({ ...holdingsQuery(api, entry.accountId), staleTime: 0 }).catch(() => null);
    const holding = current?.find((candidate) => candidate.symbol === symbol);
    const text = holding === undefined ? null : profileNoticeText(holding);
    return text === null ? null : { accountId: entry.accountId, symbol, text };
  }

  async function remove(entry: Entry) {
    setDeleting(true);
    setNotice(null);
    try {
      const result = await writes.deleteEntry(entry.id);
      if (!result.ok) {
        setDeleteError(result.message);
        return;
      }
      setTarget(null);
      writes.refresh([entry.accountId], [entry.type === "DEPOSIT" ? "deposit" : "dividend"]);
      if (entry.type === "DIVIDEND" && entry.symbol != null) {
        onDividendDeleted(entry.accountId, entry.symbol, entry.date);
      }
      setNotice(await noticeFor(entry));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3">
      <h2 id={titleId} className="text-sm font-medium">
        {TITLE}
      </h2>
      {notice !== null && (
        <div role="status" className="flex flex-col gap-1 rounded-lg bg-muted px-3 py-2 text-sm">
          <p>{notice.text}</p>
          <Link
            to={accountsLink(notice.accountId, notice.symbol)}
            className="font-medium text-primary underline underline-offset-4"
          >
            고치기
          </Link>
        </div>
      )}
      {results.some(hasFailed) && <p className="text-sm text-muted-foreground">최근 기록을 불러오지 못했습니다.</p>}
      {!results.some(hasFailed) && shown.length === 0 && results.some((result) => result.isLoading) && (
        <p className="text-sm text-muted-foreground">불러오는 중</p>
      )}
      <ul className="flex flex-col">
        {shown.map((entry) => (
          <li
            key={entry.id}
            aria-label={entryText(entry, holdings)}
            className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b py-2 text-sm tabular-nums"
          >
            <span className="text-muted-foreground">{entry.date}</span>
            <span className="text-muted-foreground">{kindLabel(entry.accountKind)}</span>
            <span>{entryWhat(entry, holdings)}</span>
            <span>{formatKrw(entry.amount)}</span>
            <Button
              variant="ghost"
              size="sm"
              className="ml-auto"
              disabled={!online}
              onClick={() => {
                setDeleteError(null);
                setTarget(entry);
              }}
            >
              지우기
            </Button>
          </li>
        ))}
      </ul>
      {hasMore && (
        <Button
          variant="ghost"
          onClick={() => {
            setLimit((current) => Math.min(current + PAGE_SIZE, MAX_LIMIT));
          }}
        >
          더 보기
        </Button>
      )}
      <Dialog
        open={target !== null}
        onOpenChange={(open) => {
          if (!open) {
            setTarget(null);
          }
        }}
      >
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>이 기록을 지울까요?</DialogTitle>
            {target !== null && <DialogDescription>{entryText(target, holdings)}</DialogDescription>}
          </DialogHeader>
          {deleteError !== null && (
            <p role="alert" className="text-sm text-destructive">
              {deleteError}
            </p>
          )}
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>취소</DialogClose>
            <Button
              variant="destructive"
              disabled={!online || deleting || target === null}
              onClick={() => {
                if (target !== null) {
                  void remove(target);
                }
              }}
            >
              지우기
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

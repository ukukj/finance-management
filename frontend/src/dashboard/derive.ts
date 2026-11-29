import type { components } from "@/api/schema.gen";
import { seoulToday } from "@/time/seoul";

type Schemas = components["schemas"];
type AccountKind = Schemas["MonthSegment"]["accountKind"];

export interface EarlyMonthPending {
  total: Schemas["KrwPair"];
  byKind: { kind: AccountKind; amount: Schemas["KrwPair"] }[];
}

export type SyncAlert = { kind: "failed"; reason: string } | { kind: "stale" } | { kind: "never" } | null;

export const STALE_AFTER_MS = 36 * 60 * 60 * 1000;

function add(left: Schemas["KrwPair"], right: Schemas["KrwPair"]): Schemas["KrwPair"] {
  return { gross: left.gross + right.gross, net: left.net + right.net };
}

export function earlyMonthPending(months: Schemas["MonthBar"][], now: Date): EarlyMonthPending | null {
  const { month } = seoulToday(now);
  const expected = months.find((bar) => bar.month === month)?.segments.filter((segment) => !segment.actual) ?? [];
  if (expected.length === 0) {
    return null;
  }
  const byKind = new Map<AccountKind, Schemas["KrwPair"]>();
  let total: Schemas["KrwPair"] = { gross: 0, net: 0 };
  for (const segment of expected) {
    byKind.set(segment.accountKind, add(byKind.get(segment.accountKind) ?? { gross: 0, net: 0 }, segment.amount));
    total = add(total, segment.amount);
  }
  return { total, byKind: Array.from(byKind, ([kind, amount]) => ({ kind, amount })) };
}

export function syncAlert(sync: Schemas["SyncStatusView"], now: Date): SyncAlert {
  if (sync.lastStatus === "FAILED") {
    return { kind: "failed", reason: sync.lastFailureReason ?? "동기화 실패" };
  }
  if (sync.lastSucceededAt == null) {
    return { kind: "never" };
  }
  if (now.getTime() - new Date(sync.lastSucceededAt).getTime() > STALE_AFTER_MS) {
    return { kind: "stale" };
  }
  return null;
}

function startedAt(sync: Schemas["SyncStatusView"] | null): number | null {
  return sync?.lastStartedAt == null ? null : new Date(sync.lastStartedAt).getTime();
}

export function isSyncFinished(before: Schemas["SyncStatusView"] | null, current: Schemas["SyncStatusView"]): boolean {
  return startedAt(current) !== startedAt(before) && current.lastStatus !== "RUNNING";
}

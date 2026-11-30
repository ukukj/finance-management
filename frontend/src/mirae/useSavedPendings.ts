import { useState } from "react";

import type { PendingDividend } from "./usePendingDividends";

export interface SavedPending {
  item: PendingDividend;
  date: string;
  amount: number;
}

export interface SavedPendings {
  byKey: Record<string, SavedPending | undefined>;
  markSaved: (saved: SavedPending) => void;
  forgetDividend: (accountId: number, symbol: string, date: string) => void;
}

export function pendingKey(accountId: number, symbol: string, month: string): string {
  return `${String(accountId)}:${symbol}:${month}`;
}

export function useSavedPendings(): SavedPendings {
  const [byKey, setByKey] = useState<Record<string, SavedPending | undefined>>({});
  return {
    byKey,
    markSaved: (saved) => {
      const key = pendingKey(saved.item.accountId, saved.item.symbol, saved.item.month);
      setByKey((previous) => ({ ...previous, [key]: saved }));
    },
    forgetDividend: (accountId, symbol, date) => {
      const key = pendingKey(accountId, symbol, date.slice(0, 7));
      setByKey((previous) => ({ ...previous, [key]: undefined }));
    },
  };
}

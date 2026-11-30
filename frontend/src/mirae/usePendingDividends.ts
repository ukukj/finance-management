import { useQueries } from "@tanstack/react-query";

import { useAccounts } from "@/accounts/useAccounts";
import { useApi } from "@/api/ApiContext";
import { dataOrThrow } from "@/api/client";
import { queryKeys } from "@/api/queryKeys";
import type { components } from "@/api/schema.gen";

type Schemas = components["schemas"];
type MiraeKind = "ISA" | "PENSION_SAVINGS";
export type MiraeAccount = Schemas["AccountView"] & { kind: MiraeKind };

export interface PendingDividend {
  accountId: number;
  accountKind: MiraeKind;
  symbol: string;
  month: string;
  expectedKrw: number;
  payDate: string | null;
}

export interface PendingDividends {
  items: PendingDividend[];
  isLoading: boolean;
  isError: boolean;
}

function hasFailed(query: { isError: boolean; failureCount: number }): boolean {
  return query.isError || query.failureCount > 0;
}

export function isMirae(account: Schemas["AccountView"]): account is MiraeAccount {
  return account.broker === "MIRAE" && account.kind !== "BROKERAGE";
}

export function usePendingDividends(): PendingDividends {
  const api = useApi();
  const accounts = useAccounts();
  const miraeAccounts = (accounts.data ?? []).filter(isMirae);
  const results = useQueries({
    queries: miraeAccounts.map((account) => ({
      queryKey: queryKeys.pending(account.id),
      queryFn: async ({ signal }: { signal: AbortSignal }) =>
        dataOrThrow(
          await api.GET("/api/accounts/{id}/pending-dividends", { params: { path: { id: account.id } }, signal }),
        ),
    })),
  });
  const items = miraeAccounts.flatMap((account, index) =>
    (results[index]?.data ?? []).map((pending) => ({
      accountId: account.id,
      accountKind: account.kind,
      symbol: pending.symbol,
      month: pending.month,
      expectedKrw: pending.expectedKrw,
      payDate: pending.payDate ?? null,
    })),
  );
  return {
    items,
    isLoading: accounts.isLoading || results.some((result) => result.isLoading),
    isError: hasFailed(accounts) || results.some(hasFailed),
  };
}

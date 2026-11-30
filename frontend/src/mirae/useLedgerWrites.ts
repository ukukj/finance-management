import { useQueryClient } from "@tanstack/react-query";

import { useApi } from "@/api/ApiContext";
import { queryKeys } from "@/api/queryKeys";
import type { components } from "@/api/schema.gen";
import { DELETE_FAILED, SAVE_FAILED, settle, type WriteResult } from "@/api/writeResult";

type Schemas = components["schemas"];

export type { WriteResult };

export type WriteKind = "dividend" | "deposit";

export function useLedgerWrites() {
  const api = useApi();
  const queryClient = useQueryClient();

  return {
    saveDividend: (accountId: number, body: Schemas["ManualDividendRequest"]): Promise<WriteResult> =>
      settle(
        () => api.POST("/api/accounts/{id}/dividends", { params: { path: { id: accountId } }, body }),
        SAVE_FAILED,
      ),
    saveDeposit: (accountId: number, body: Schemas["DepositRequest"]): Promise<WriteResult> =>
      settle(() => api.POST("/api/accounts/{id}/deposits", { params: { path: { id: accountId } }, body }), SAVE_FAILED),
    deleteEntry: (entryId: number): Promise<WriteResult> =>
      settle(() => api.DELETE("/api/ledger-entries/{id}", { params: { path: { id: entryId } } }), DELETE_FAILED),
    refresh: (accountIds: readonly number[], kinds: readonly WriteKind[]) => {
      const keys = [
        ...accountIds.flatMap((accountId) => [
          queryKeys.pending(accountId),
          queryKeys.ledgerEntries(accountId),
          queryKeys.holdings(accountId),
        ]),
        queryKeys.dashboard,
        ...(kinds.includes("deposit") ? [queryKeys.taxCards] : []),
      ];
      keys.forEach((queryKey) => {
        void queryClient.invalidateQueries({ queryKey });
      });
    },
  };
}

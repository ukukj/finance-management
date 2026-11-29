import { useQueryClient } from "@tanstack/react-query";

import { useApi } from "@/api/ApiContext";
import { apiFailure } from "@/api/apiError";
import { queryKeys } from "@/api/queryKeys";
import type { components } from "@/api/schema.gen";

type Schemas = components["schemas"];

export type WriteResult = { ok: true } | { ok: false; message: string; fields: Record<string, string> };

export type WriteKind = "dividend" | "deposit";

const SAVE_FAILED = "저장하지 못했습니다. 잠시 뒤 다시 시도해 주세요.";
const DELETE_FAILED = "지우지 못했습니다. 잠시 뒤 다시 시도해 주세요.";

async function settle(
  call: () => Promise<{ response: Response; error?: unknown }>,
  fallback: string,
): Promise<WriteResult> {
  try {
    const { response, error } = await call();
    if (response.ok) {
      return { ok: true };
    }
    const failure = apiFailure(response.status, error);
    return { ok: false, message: failure.message ?? fallback, fields: failure.fields };
  } catch {
    return { ok: false, message: fallback, fields: {} };
  }
}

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

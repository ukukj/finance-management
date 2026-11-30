import { type QueryKey, useQueryClient } from "@tanstack/react-query";

import { useApi } from "@/api/ApiContext";
import { queryKeys } from "@/api/queryKeys";
import type { components } from "@/api/schema.gen";
import { DELETE_FAILED, SAVE_FAILED, settle, type WriteResult } from "@/api/writeResult";

type Schemas = components["schemas"];

export function useAccountWrites() {
  const api = useApi();
  const queryClient = useQueryClient();

  async function settleAndRefresh(
    call: () => Promise<{ response: Response; error?: unknown }>,
    fallback: string,
    keys: readonly QueryKey[],
  ): Promise<WriteResult> {
    const result = await settle(call, fallback);
    if (result.ok) {
      keys.forEach((queryKey) => {
        void queryClient.invalidateQueries({ queryKey });
      });
    }
    return result;
  }

  const accountKeys = [queryKeys.accounts, queryKeys.taxCards, queryKeys.dashboard];
  const holdingKeys = (accountId: number) => [
    queryKeys.holdings(accountId),
    queryKeys.dashboard,
    queryKeys.pending(accountId),
  ];

  return {
    createAccount: (body: Schemas["CreateAccountRequest"]) =>
      settleAndRefresh(() => api.POST("/api/accounts", { body }), SAVE_FAILED, accountKeys),
    updateAccount: (accountId: number, body: Schemas["UpdateAccountRequest"]) =>
      settleAndRefresh(
        () => api.PATCH("/api/accounts/{id}", { params: { path: { id: accountId } }, body }),
        SAVE_FAILED,
        accountKeys,
      ),
    putHolding: (accountId: number, symbol: string, body: Schemas["PutHoldingRequest"]) =>
      settleAndRefresh(
        () => api.PUT("/api/accounts/{id}/holdings/{symbol}", { params: { path: { id: accountId, symbol } }, body }),
        SAVE_FAILED,
        holdingKeys(accountId),
      ),
    deleteHolding: (accountId: number, symbol: string) =>
      settleAndRefresh(
        () => api.DELETE("/api/accounts/{id}/holdings/{symbol}", { params: { path: { id: accountId, symbol } } }),
        DELETE_FAILED,
        holdingKeys(accountId),
      ),
    putProfile: (accountId: number, symbol: string, body: Schemas["PutDividendProfileRequest"]) =>
      settleAndRefresh(
        () =>
          api.PUT("/api/accounts/{id}/dividend-profiles/{symbol}", {
            params: { path: { id: accountId, symbol } },
            body,
          }),
        SAVE_FAILED,
        holdingKeys(accountId),
      ),
  };
}

import { type QueryKey, useQuery, useQueryClient } from "@tanstack/react-query";

import { useApi } from "@/api/ApiContext";
import { dataOrThrow } from "@/api/client";
import { queryKeys } from "@/api/queryKeys";
import { DELETE_FAILED, SAVE_FAILED, settle, type WriteResult } from "@/api/writeResult";

const ADD_FAILED = "추가하지 못했습니다. 잠시 뒤 다시 시도해 주세요.";

export function useWatchlist() {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.watchlist,
    queryFn: async ({ signal }) => dataOrThrow(await api.GET("/api/watchlist", { signal })),
  });
}

export function usePrinciples() {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.principles,
    queryFn: async ({ signal }) => dataOrThrow(await api.GET("/api/principles", { signal })),
  });
}

export function useWatchlistWrites() {
  const api = useApi();
  const queryClient = useQueryClient();

  async function settleAndRefresh(
    call: () => Promise<{ response: Response; error?: unknown }>,
    fallback: string,
    queryKey: QueryKey,
  ): Promise<WriteResult> {
    const result = await settle(call, fallback);
    if (result.ok) {
      void queryClient.invalidateQueries({ queryKey });
    }
    return result;
  }

  return {
    addItem: (symbol: string) =>
      settleAndRefresh(() => api.POST("/api/watchlist", { body: { symbol } }), ADD_FAILED, queryKeys.watchlist),
    deleteItem: (id: number) =>
      settleAndRefresh(
        () => api.DELETE("/api/watchlist/{id}", { params: { path: { id } } }),
        DELETE_FAILED,
        queryKeys.watchlist,
      ),
    putPrinciples: (content: string) =>
      settleAndRefresh(() => api.PUT("/api/principles", { body: { content } }), SAVE_FAILED, queryKeys.principles),
  };
}

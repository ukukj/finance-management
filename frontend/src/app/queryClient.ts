import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { QueryClient } from "@tanstack/react-query";
import type { PersistQueryClientProviderProps } from "@tanstack/react-query-persist-client";

import { queryRoots } from "@/api/queryKeys";

export const PERSIST_KEY = "investment-dashboard-query-cache";

const CACHE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

const persistedRoots: readonly unknown[] = [
  queryRoots.dashboard,
  queryRoots.taxCards,
  queryRoots.accounts,
  queryRoots.pending,
  queryRoots.watchlist,
  queryRoots.principles,
];

export interface AppQueryCache {
  queryClient: QueryClient;
  persistOptions: PersistQueryClientProviderProps["persistOptions"];
  clear: () => Promise<void>;
}

export function createAppQueryCache(): AppQueryCache {
  const queryClient = new QueryClient({ defaultOptions: { queries: { gcTime: CACHE_MAX_AGE_MS } } });
  const persister = createAsyncStoragePersister({ storage: window.localStorage, key: PERSIST_KEY, throttleTime: 0 });
  return {
    queryClient,
    persistOptions: {
      persister,
      maxAge: CACHE_MAX_AGE_MS,
      buster: __API_CONTRACT_HASH__,
      dehydrateOptions: {
        shouldDehydrateQuery: (query) => query.state.data !== undefined && persistedRoots.includes(query.queryKey[0]),
      },
    },
    clear: async () => {
      queryClient.clear();
      await persister.removeClient();
    },
  };
}

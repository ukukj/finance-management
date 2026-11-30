import { queryOptions } from "@tanstack/react-query";

import { type Api, dataOrThrow } from "@/api/client";
import { queryKeys } from "@/api/queryKeys";

export function holdingsQuery(api: Api, accountId: number) {
  return queryOptions({
    queryKey: queryKeys.holdings(accountId),
    queryFn: async ({ signal }) =>
      dataOrThrow(await api.GET("/api/accounts/{id}/holdings", { params: { path: { id: accountId } }, signal })),
  });
}

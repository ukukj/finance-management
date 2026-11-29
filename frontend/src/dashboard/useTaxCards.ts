import { useQuery } from "@tanstack/react-query";

import { useApi } from "@/api/ApiContext";
import { dataOrThrow } from "@/api/client";
import { queryKeys } from "@/api/queryKeys";

export function useTaxCards() {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.taxCards,
    queryFn: async ({ signal }) => dataOrThrow(await api.GET("/api/tax-cards", { signal })),
  });
}

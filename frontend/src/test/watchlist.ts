import { http, HttpResponse } from "msw";

import type { components } from "@/api/schema.gen";

type Schemas = components["schemas"];

export function principlesServe(content: string) {
  return http.get("/api/principles", () =>
    HttpResponse.json<Schemas["PrinciplesView"]>({
      content,
      updatedAt: content === "" ? null : "2026-12-01T09:00:00+09:00",
    }),
  );
}

export function watchlistServe(items: Schemas["WatchlistItemView"][]) {
  return http.get("/api/watchlist", () => HttpResponse.json(items));
}

export const kodex200: Schemas["WatchlistItemView"] = {
  id: 7,
  symbol: "069500",
  name: "KODEX 200",
  pricesUntil: "2026-12-01",
  correlations: [
    { symbol: "329200", name: "TIGER 리츠부동산인프라", status: "OK", coefficient: -0.12, weeks: 156 },
    { symbol: "486290", name: "TIGER 미국나스닥100타겟데일리커버드콜", status: "OK", coefficient: 0.4, weeks: 127 },
    { symbol: "0219E0", name: "KODEX 200커버드콜액티브", status: "TOO_FEW_WEEKS", coefficient: null, weeks: 20 },
    { symbol: "279570", name: "케이뱅크", status: "TOO_FEW_WEEKS", coefficient: null, weeks: 0 },
    { symbol: "336370", name: "솔루스첨단소재", status: "FLAT", coefficient: null, weeks: 40 },
  ],
};

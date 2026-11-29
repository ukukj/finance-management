import { http, HttpResponse } from "msw";

import type { components } from "@/api/schema.gen";

type Schemas = components["schemas"];

export const syncedRecently: Schemas["SyncStatusView"] = {
  lastSucceededAt: "2026-12-02T04:10:00+09:00",
  lastStatus: "SUCCEEDED",
  lastStartedAt: "2026-12-02T04:08:00+09:00",
  lastFailureReason: null,
};

export function dashboardResponse({
  months = [],
  sync = syncedRecently,
}: { months?: Schemas["MonthBar"][]; sync?: Schemas["SyncStatusView"] } = {}): Schemas["DashboardResponse"] {
  return {
    headline: {
      received: { gross: 1284000, net: 1087000 },
      receivedSpendable: { gross: 904000, net: 765000 },
      receivedLocked: { gross: 380000, net: 322000 },
      nextMonthExpected: { gross: 212000, net: 180000 },
      yearTotalExpected: { gross: 1496000, net: 1267000 },
    },
    months,
    holdings: [],
    sync,
  };
}

export function dashboardServes(body: Schemas["DashboardResponse"]) {
  return http.get("/api/dashboard", () => HttpResponse.json(body));
}

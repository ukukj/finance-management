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
  holdings = [],
  sync = syncedRecently,
}: {
  months?: Schemas["MonthBar"][];
  holdings?: Schemas["HoldingRow"][];
  sync?: Schemas["SyncStatusView"];
} = {}): Schemas["DashboardResponse"] {
  return {
    headline: {
      received: { gross: 1284000, net: 1087000 },
      receivedSpendable: { gross: 904000, net: 765000 },
      receivedLocked: { gross: 380000, net: 322000 },
      nextMonthExpected: { gross: 212000, net: 180000 },
      yearTotalExpected: { gross: 1496000, net: 1267000 },
    },
    months,
    holdings,
    sync,
  };
}

export function dashboardServes(body: Schemas["DashboardResponse"]) {
  return http.get("/api/dashboard", () => HttpResponse.json(body));
}

export function holdingRow(
  row: Pick<Schemas["HoldingRow"], "symbol" | "name"> & Partial<Schemas["HoldingRow"]>,
): Schemas["HoldingRow"] {
  return {
    accountId: 1,
    accountKind: "BROKERAGE",
    currency: "KRW",
    lastPaidDate: null,
    lastPaid: null,
    perShare: 150,
    nextPayMonth: null,
    profileSource: "AUTO",
    needsDividendInfo: false,
    ...row,
  };
}

export const noAccountCard = { status: "NO_ACCOUNT", accountId: null, figures: null, missingRuleYear: null } as const;

export const noTaxAccounts: Schemas["TaxCardResponse"] = { pension: noAccountCard, isa: noAccountCard };

export const pensionOk: Schemas["CardPensionFigures"] = {
  status: "OK",
  accountId: 2,
  figures: {
    paidThisYear: 4200000,
    creditLimit: 6000000,
    remaining: 1800000,
    daysLeft: 29,
    monthlyNeeded: 1800000,
    credit: null,
  },
  missingRuleYear: null,
};

export const isaOk: Schemas["CardIsaFigures"] = {
  status: "OK",
  accountId: 3,
  figures: {
    annualAvailable: 20000000,
    paidThisYear: 12000000,
    remaining: 8000000,
    maturityDate: "2029-03-14",
    transferDeadline: "2029-05-13",
  },
  missingRuleYear: null,
};

export function taxCardsServe(body: Schemas["TaxCardResponse"]) {
  return http.get("/api/tax-cards", () => HttpResponse.json(body));
}

export function accountsServe(accounts: Schemas["AccountView"][]) {
  return http.get("/api/accounts", () => HttpResponse.json(accounts));
}

export function pendingServes(accountId: number, items: Schemas["PendingDividendView"][]) {
  return http.get(`/api/accounts/${String(accountId)}/pending-dividends`, () => HttpResponse.json(items));
}

import { http, HttpResponse } from "msw";

import type { components } from "@/api/schema.gen";

type Schemas = components["schemas"];

export const tossAccount: Schemas["AccountView"] = {
  id: 1,
  kind: "BROKERAGE",
  broker: "TOSS",
  name: "가상 토스",
  priorContributionTotal: 0,
};

export const isaAccount: Schemas["AccountView"] = {
  id: 2,
  kind: "ISA",
  broker: "MIRAE",
  name: "가상 ISA",
  priorContributionTotal: 0,
};

export const pensionAccount: Schemas["AccountView"] = {
  id: 3,
  kind: "PENSION_SAVINGS",
  broker: "MIRAE",
  name: "가상 연금",
  priorContributionTotal: 0,
};

export function holdingsServe(accountId: number, holdings: Schemas["HoldingView"][]) {
  return http.get(`/api/accounts/${String(accountId)}/holdings`, () => HttpResponse.json(holdings));
}

export function ledgerEntriesServe(accountId: number, entries: Schemas["ManualLedgerEntryView"][]) {
  return http.get(`/api/accounts/${String(accountId)}/ledger-entries`, () => HttpResponse.json(entries));
}

export function sameDayDeposits(count: number, date: string): Schemas["ManualLedgerEntryView"][] {
  return Array.from({ length: count }, (_, index) => ({ id: 1000 + index, type: "DEPOSIT", date, amount: 1000 }));
}

export function created(id: number) {
  return HttpResponse.json<Schemas["LedgerEntryCreated"]>({ id }, { status: 201 });
}

export function apiError(status: number, body: Schemas["ApiError"]) {
  return HttpResponse.json(body, { status });
}

export function serverError() {
  return HttpResponse.json(
    { type: "about:blank", title: "Internal Server Error", status: 500 },
    { status: 500, headers: { "Content-Type": "application/problem+json" } },
  );
}

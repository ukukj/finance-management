import type { components } from "@/api/schema.gen";

type HoldingRow = components["schemas"]["HoldingRow"];

export interface HoldingInfo {
  name: string;
  lastPaidDate: string | null;
}

export type HoldingLookup = (accountId: number, symbol: string) => HoldingInfo | undefined;

function holdingKey(accountId: number, symbol: string): string {
  return `${String(accountId)}:${symbol}`;
}

export function holdingLookup(holdings: readonly HoldingRow[] | undefined): HoldingLookup {
  const byKey = new Map(
    (holdings ?? []).map((holding) => [
      holdingKey(holding.accountId, holding.symbol),
      { name: holding.name, lastPaidDate: holding.lastPaidDate ?? null },
    ]),
  );
  return (accountId, symbol) => byKey.get(holdingKey(accountId, symbol));
}

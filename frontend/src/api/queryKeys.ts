export const queryRoots = {
  dashboard: "dashboard",
  taxCards: "tax-cards",
  accounts: "accounts",
  pending: "pending-dividends",
  holdings: "holdings",
  ledgerEntries: "ledger-entries",
  syncLatest: "sync-latest",
  watchlist: "watchlist",
  principles: "principles",
} as const;

export const queryKeys = {
  dashboard: [queryRoots.dashboard] as const,
  taxCards: [queryRoots.taxCards] as const,
  accounts: [queryRoots.accounts] as const,
  pending: (accountId: number) => [queryRoots.pending, accountId] as const,
  holdings: (accountId: number) => [queryRoots.holdings, accountId] as const,
  ledgerEntries: (accountId: number) => [queryRoots.ledgerEntries, accountId] as const,
  ledgerEntriesUpTo: (accountId: number, limit: number) => [queryRoots.ledgerEntries, accountId, limit] as const,
  syncLatest: [queryRoots.syncLatest] as const,
  watchlist: [queryRoots.watchlist] as const,
  principles: [queryRoots.principles] as const,
};

export const routes = {
  dashboard: "/",
  input: "/input",
  accounts: "/accounts",
  watchlist: "/watchlist",
  login: "/login",
} as const;

export function accountsLink(accountId: number, symbol: string): string {
  return `${routes.accounts}?${new URLSearchParams({ account: String(accountId), symbol }).toString()}`;
}

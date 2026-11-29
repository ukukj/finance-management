const krw = new Intl.NumberFormat("ko-KR");
const perShare = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 2 });

export function formatKrw(value: number): string {
  return `${krw.format(value)}원`;
}

export function formatPerShare(value: number, currency: string): string {
  const amount = perShare.format(value);
  return currency === "KRW" ? `${amount}원` : `${amount} ${currency}`;
}

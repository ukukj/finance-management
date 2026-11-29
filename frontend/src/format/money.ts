const krw = new Intl.NumberFormat("ko-KR");

export function formatKrw(value: number): string {
  return `${krw.format(value)}원`;
}

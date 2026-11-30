const seoulParts = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function seoulPart(parts: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPartTypes): string {
  const part = parts.find((candidate) => candidate.type === type);
  if (part === undefined) {
    throw new Error(`서울 시각에 ${type} 값이 없습니다.`);
  }
  return part.value;
}

export function seoulToday(now: Date): { year: number; month: number; day: number } {
  const parts = seoulParts.formatToParts(now);
  return {
    year: Number(seoulPart(parts, "year")),
    month: Number(seoulPart(parts, "month")),
    day: Number(seoulPart(parts, "day")),
  };
}

export function formatSeoulDateTime(instant: Date): string {
  const parts = seoulParts.formatToParts(instant);
  return `${seoulPart(parts, "month")}월 ${seoulPart(parts, "day")}일 ${seoulPart(parts, "hour")}:${seoulPart(parts, "minute")}`;
}

export function seoulIsoDate(now: Date): string {
  const { year, month, day } = seoulToday(now);
  return `${String(year)}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

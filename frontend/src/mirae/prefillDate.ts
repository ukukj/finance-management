function lastDayOf(month: string): number {
  return new Date(Date.UTC(Number(month.slice(0, 4)), monthNumber(month), 0)).getUTCDate();
}

export function prefillDate(month: string, lastPaidDate: string | null, today: string): string {
  const lastDay = lastDayOf(month);
  if (lastPaidDate !== null) {
    const day = Math.min(Number(lastPaidDate.slice(8, 10)), lastDay);
    const sameDay = `${month}-${String(day).padStart(2, "0")}`;
    return sameDay > today ? today : sameDay;
  }
  if (today.startsWith(`${month}-`)) {
    return today;
  }
  return `${month}-${String(lastDay)}`;
}

export function isInMonth(date: string, month: string): boolean {
  return date.startsWith(`${month}-`);
}

export function monthNumber(month: string): number {
  return Number(month.slice(5, 7));
}

const grouped = new Intl.NumberFormat("ko-KR");
const PLAIN_DECIMAL = /^(\d*)(?:\.(\d+))?$/;
const UPPER_UNITS = ["만", "억", "조"];
const GROUP = 10000;

export function koreanUnitPreview(raw: string, unit: string): string | null {
  const match = PLAIN_DECIMAL.exec(raw.trim());
  if (match === null) {
    return null;
  }
  const [, wholeText, fraction] = match;
  if (wholeText === "" && fraction === undefined) {
    return null;
  }
  const whole = Number(wholeText);
  if (!Number.isSafeInteger(whole)) {
    return null;
  }
  const parts: string[] = [];
  const ones = whole % GROUP;
  if (ones > 0 || whole === 0 || fraction !== undefined) {
    parts.push(fraction === undefined ? grouped.format(ones) : `${grouped.format(ones)}.${fraction}`);
  }
  let rest = Math.floor(whole / GROUP);
  for (const label of UPPER_UNITS) {
    const group = rest % GROUP;
    if (group > 0) {
      parts.unshift(`${grouped.format(group)}${label}`);
    }
    rest = Math.floor(rest / GROUP);
  }
  return `${parts.join(" ")}${unit}`;
}

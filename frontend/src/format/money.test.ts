import { describe, expect, it } from "vitest";

import { formatKrw, formatPerShare } from "./money";

describe("원 금액 표시", () => {
  it("원 금액은 천 단위로 끊고 원을 붙인다", () => {
    expect(formatKrw(1284000)).toBe("1,284,000원");
  });

  it("0 원은 0원이다", () => {
    expect(formatKrw(0)).toBe("0원");
  });
});

describe("주당 배당 표시", () => {
  it("원화 주당 배당은 소수 둘째 자리까지 반올림해 천 단위로 끊고 원을 붙인다", () => {
    expect(formatPerShare(1234.567, "KRW")).toBe("1,234.57원");
  });

  it("외화 주당 배당은 소수 둘째 자리까지 반올림하고 통화 코드를 붙인다", () => {
    expect(formatPerShare(0.3612, "USD")).toBe("0.36 USD");
  });
});

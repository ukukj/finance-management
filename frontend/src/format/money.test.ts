import { describe, expect, it } from "vitest";

import { formatKrw } from "./money";

describe("원 금액 표시", () => {
  it("원 금액은 천 단위로 끊고 원을 붙인다", () => {
    expect(formatKrw(1284000)).toBe("1,284,000원");
  });

  it("0 원은 0원이다", () => {
    expect(formatKrw(0)).toBe("0원");
  });
});

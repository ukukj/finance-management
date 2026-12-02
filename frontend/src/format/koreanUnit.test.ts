import { describe, expect, it } from "vitest";

import { koreanUnitPreview } from "./koreanUnit";

describe("입력값 한글 단위 미리보기", () => {
  it("만 미만은 천 단위 쉼표만 찍고 단위를 붙인다", () => {
    expect(koreanUnitPreview("9999", "원")).toBe("9,999원");
  });

  it("만 이상은 만 단위로 끊고 나머지는 천 단위 쉼표를 찍는다", () => {
    expect(koreanUnitPreview("1234567", "원")).toBe("123만 4,567원");
  });

  it("정확히 만이면 나머지 자리를 붙이지 않는다", () => {
    expect(koreanUnitPreview("10000", "원")).toBe("1만원");
  });

  it("억·만·나머지를 모두 보인다", () => {
    expect(koreanUnitPreview("123456789", "원")).toBe("1억 2,345만 6,789원");
  });

  it("0 인 중간 단위는 건너뛴다", () => {
    expect(koreanUnitPreview("100000005", "원")).toBe("1억 5원");
  });

  it("0 은 0 에 단위를 붙인다", () => {
    expect(koreanUnitPreview("0", "원")).toBe("0원");
  });

  it("소수는 입력한 소수 자리를 그대로 이어 붙인다", () => {
    expect(koreanUnitPreview("12345.25", "주")).toBe("1만 2,345.25주");
  });

  it("만 단위로 나누어떨어져도 입력한 소수는 버리지 않는다", () => {
    expect(koreanUnitPreview("10000.5", "주")).toBe("1만 0.5주");
  });

  it("정수 자리 없이 소수점으로 시작하면 0 을 앞에 붙인다", () => {
    expect(koreanUnitPreview(".5", "주")).toBe("0.5주");
  });

  it("앞뒤 공백은 무시한다", () => {
    expect(koreanUnitPreview(" 1234 ", "주")).toBe("1,234주");
  });

  it("빈 입력은 미리보기가 없다", () => {
    expect(koreanUnitPreview("", "원")).toBeNull();
  });

  it("소수점만 있으면 미리보기가 없다", () => {
    expect(koreanUnitPreview(".", "주")).toBeNull();
  });

  it("음수는 미리보기가 없다", () => {
    expect(koreanUnitPreview("-5", "원")).toBeNull();
  });

  it("지수 표기는 미리보기가 없다", () => {
    expect(koreanUnitPreview("1e5", "원")).toBeNull();
  });

  it("안전한 정수 범위의 최댓값까지 조 단위로 보인다", () => {
    expect(koreanUnitPreview("9007199254740991", "원")).toBe("9,007조 1,992억 5,474만 991원");
  });

  it("안전한 정수 범위를 넘으면 틀린 값 대신 미리보기를 보이지 않는다", () => {
    expect(koreanUnitPreview("9007199254740993", "원")).toBeNull();
  });
});

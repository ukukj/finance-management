import { describe, expect, it } from "vitest";

import type { components } from "@/api/schema.gen";

import { earlyMonthPending, isSyncFinished, syncAlert } from "./derive";

type Schemas = components["schemas"];

const now = new Date("2026-12-02T09:00:00+09:00");

function syncStatus(overrides: Partial<Schemas["SyncStatusView"]>): Schemas["SyncStatusView"] {
  return {
    lastSucceededAt: "2026-12-02T04:10:00+09:00",
    lastStatus: "SUCCEEDED",
    lastStartedAt: "2026-12-02T04:08:00+09:00",
    lastFailureReason: null,
    ...overrides,
  };
}

describe("동기화 경고", () => {
  it("동기화 기록이 FAILED 면 사유 그대로 실패 경고다", () => {
    const sync = syncStatus({ lastStatus: "FAILED", lastFailureReason: "동기화 실패: 토스 키 없음" });

    expect(syncAlert(sync, now)).toEqual({ kind: "failed", reason: "동기화 실패: 토스 키 없음" });
  });

  it("FAILED 인데 사유가 없으면 '동기화 실패' 경고다", () => {
    const sync = syncStatus({ lastStatus: "FAILED", lastFailureReason: null });

    expect(syncAlert(sync, now)).toEqual({ kind: "failed", reason: "동기화 실패" });
  });

  it("마지막 성공이 36시간 넘게 지났으면 오래됨 경고다", () => {
    const sync = syncStatus({ lastSucceededAt: "2026-11-30T20:59:00+09:00" });

    expect(syncAlert(sync, now)).toEqual({ kind: "stale" });
  });

  it("마지막 성공이 36시간 안이면 경고가 없다", () => {
    const sync = syncStatus({ lastSucceededAt: "2026-11-30T21:01:00+09:00" });

    expect(syncAlert(sync, now)).toBeNull();
  });

  it("성공한 적이 없으면 이력 없음 경고다", () => {
    const sync = syncStatus({ lastSucceededAt: null, lastStatus: null, lastStartedAt: null });

    expect(syncAlert(sync, now)).toEqual({ kind: "never" });
  });
});

describe("월초 줄", () => {
  it("이번 달 막대에 예상 몫이 있으면 합계와 계좌 종류별 금액을 준다", () => {
    const months: Schemas["MonthBar"][] = [
      {
        month: 12,
        segments: [
          { accountKind: "BROKERAGE", actual: false, amount: { gross: 156000, net: 132000 } },
          { accountKind: "ISA", actual: false, amount: { gross: 30000, net: 30000 } },
          { accountKind: "BROKERAGE", actual: true, amount: { gross: 40000, net: 34000 } },
        ],
        items: [],
      },
    ];

    const pending = earlyMonthPending(months, now);

    expect(pending?.total).toEqual({ gross: 186000, net: 162000 });
    expect(pending?.byKind.filter((entry) => entry.kind === "BROKERAGE")).toEqual([
      { kind: "BROKERAGE", amount: { gross: 156000, net: 132000 } },
    ]);
    expect(pending?.byKind.filter((entry) => entry.kind === "ISA")).toEqual([
      { kind: "ISA", amount: { gross: 30000, net: 30000 } },
    ]);
  });

  it("이번 달이 실제 몫뿐이면 월초 줄이 없다", () => {
    const months: Schemas["MonthBar"][] = [
      {
        month: 12,
        segments: [{ accountKind: "BROKERAGE", actual: true, amount: { gross: 40000, net: 34000 } }],
        items: [],
      },
    ];

    expect(earlyMonthPending(months, now)).toBeNull();
  });

  it("UTC 로는 지난달 마지막 날이어도 서울 날짜의 달 막대를 본다", () => {
    const months: Schemas["MonthBar"][] = [
      { month: 11, segments: [{ accountKind: "ISA", actual: false, amount: { gross: 21000, net: 21000 } }], items: [] },
      { month: 12, segments: [{ accountKind: "ISA", actual: false, amount: { gross: 30000, net: 30000 } }], items: [] },
    ];

    const pending = earlyMonthPending(months, new Date("2026-11-30T15:30:00Z"));

    expect(pending?.total).toEqual({ gross: 30000, net: 30000 });
  });
});

describe("지금 동기화 완료 판정", () => {
  const before = syncStatus({ lastStatus: "SUCCEEDED", lastStartedAt: "2026-12-02T04:08:00+09:00" });

  it("시작 시각이 바뀌고 RUNNING 이 아니면 동기화가 끝난 것이다", () => {
    const current = syncStatus({ lastStatus: "SUCCEEDED", lastStartedAt: "2026-12-02T09:00:05+09:00" });

    expect(isSyncFinished(before, current)).toBe(true);
  });

  it("시작 시각이 같으면 동기화가 끝나지 않은 것이다", () => {
    const current = syncStatus({ lastStatus: "SUCCEEDED", lastStartedAt: "2026-12-02T04:08:00+09:00" });

    expect(isSyncFinished(before, current)).toBe(false);
  });

  it("시작 시각이 바뀌어도 RUNNING 이면 동기화가 끝나지 않은 것이다", () => {
    const current = syncStatus({ lastStatus: "RUNNING", lastStartedAt: "2026-12-02T09:00:05+09:00" });

    expect(isSyncFinished(before, current)).toBe(false);
  });
});

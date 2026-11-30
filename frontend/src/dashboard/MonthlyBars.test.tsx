import { fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { components } from "@/api/schema.gen";
import { signedIn } from "@/test/auth";
import { accountsServe, dashboardResponse, dashboardServes, noTaxAccounts, taxCardsServe } from "@/test/dashboard";
import { renderDashboard } from "@/test/renderDashboard";
import { server } from "@/test/server";

type Schemas = components["schemas"];

const NOW = new Date("2026-12-02T09:00:00+09:00");

function item(fields: Partial<Schemas["MonthItem"]> & Pick<Schemas["MonthItem"], "accountKind">): Schemas["MonthItem"] {
  return {
    accountId: 1,
    symbol: "0000A0",
    name: "테스트 ETF",
    paidDate: null,
    amount: { gross: 10000, net: 10000 },
    actual: false,
    ...fields,
  };
}

const months: Schemas["MonthBar"][] = [
  {
    month: 11,
    segments: [{ accountKind: "ISA", actual: true, amount: { gross: 30000, net: 30000 } }],
    items: [
      item({
        accountKind: "ISA",
        accountId: 2,
        paidDate: "2026-11-03",
        actual: true,
        amount: { gross: 30000, net: 30000 },
      }),
    ],
  },
  {
    month: 12,
    segments: [{ accountKind: "BROKERAGE", actual: false, amount: { gross: 156000, net: 132000 } }],
    items: [
      item({
        accountKind: "BROKERAGE",
        symbol: "0219E0",
        name: "KODEX 200커버드콜액티브",
        amount: { gross: 156000, net: 132000 },
      }),
    ],
  },
];

beforeEach(() => {
  vi.setSystemTime(NOW);
  server.use(signedIn(), dashboardServes(dashboardResponse()), taxCardsServe(noTaxAccounts), accountsServe([]));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("월별 막대", () => {
  it("막대 조각마다 월·계좌·금액을 읽을 수 있고 예상 몫에는 추정이 붙는다", async () => {
    server.use(dashboardServes(dashboardResponse({ months })));

    renderDashboard();

    expect(await screen.findByRole("img", { name: "12월 토스 156,000원 추정" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "11월 ISA 30,000원" })).toBeInTheDocument();
  });

  it("세후 모드면 막대 이름이 세후 금액이다", async () => {
    server.use(dashboardServes(dashboardResponse({ months })));
    renderDashboard();
    await screen.findByRole("img", { name: "12월 토스 156,000원 추정" });

    fireEvent.click(screen.getByRole("button", { name: "세후" }));

    expect(screen.getByRole("img", { name: "12월 토스 132,000원 추정" })).toBeInTheDocument();
  });
});

describe("월 내역", () => {
  it("월을 누르면 그 달 계좌별 합계와 종목·결제일·금액을 보이고 다시 누르면 닫는다", async () => {
    server.use(dashboardServes(dashboardResponse({ months })));
    renderDashboard();

    fireEvent.click(await screen.findByRole("button", { name: "11월 내역" }));

    expect(screen.getByRole("button", { name: "11월 내역" })).toHaveAttribute("aria-pressed", "true");
    const detail = screen.getByRole("region", { name: "11월 배당 내역" });
    const isa = within(detail).getByRole("listitem", { name: "ISA" });
    expect(within(isa).getByRole("listitem", { name: "테스트 ETF 11/03 30,000원" })).toBeInTheDocument();
    expect(within(detail).queryByText("추정")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "11월 내역" }));

    expect(screen.queryByRole("region", { name: "11월 배당 내역" })).not.toBeInTheDocument();
  });

  it("다른 달을 누르면 그 달 내역으로 바뀐다", async () => {
    server.use(dashboardServes(dashboardResponse({ months })));
    renderDashboard();
    fireEvent.click(await screen.findByRole("button", { name: "11월 내역" }));

    fireEvent.click(screen.getByRole("button", { name: "12월 내역" }));

    expect(screen.queryByRole("region", { name: "11월 배당 내역" })).not.toBeInTheDocument();
    expect(screen.getByRole("region", { name: "12월 배당 내역" })).toBeInTheDocument();
  });

  it("토스의 아직 안 받은 몫은 추정으로 보인다", async () => {
    server.use(dashboardServes(dashboardResponse({ months })));
    renderDashboard();

    fireEvent.click(await screen.findByRole("button", { name: "12월 내역" }));

    const detail = screen.getByRole("region", { name: "12월 배당 내역" });
    expect(
      within(detail).getByRole("listitem", { name: "KODEX 200커버드콜액티브 추정 156,000원" }),
    ).toBeInTheDocument();
  });

  it("미래에셋 계좌의 이번 달 안 받은 몫은 확인 대기, 다음 달 몫은 추정으로 보인다", async () => {
    const mirae: Schemas["MonthBar"][] = [
      {
        month: 12,
        segments: [{ accountKind: "PENSION_SAVINGS", actual: false, amount: { gross: 9720, net: 9720 } }],
        items: [item({ accountKind: "PENSION_SAVINGS", name: "연금 ETF", amount: { gross: 9720, net: 9720 } })],
      },
    ];
    server.use(dashboardServes(dashboardResponse({ months: mirae })));
    renderDashboard();

    fireEvent.click(await screen.findByRole("button", { name: "12월 내역" }));

    const detail = screen.getByRole("region", { name: "12월 배당 내역" });
    expect(within(detail).getByRole("listitem", { name: "연금 ETF 확인 대기 9,720원" })).toBeInTheDocument();
  });

  it("발표된 지급일이 있으면 그 날짜에 예정으로 보이고, 미래에셋은 지급일이 지나면 확인 대기로 보인다", async () => {
    const announced: Schemas["MonthBar"][] = [
      {
        month: 12,
        segments: [
          { accountKind: "BROKERAGE", actual: false, amount: { gross: 12100, net: 12100 } },
          { accountKind: "ISA", actual: false, amount: { gross: 11300, net: 11300 } },
        ],
        items: [
          item({
            accountKind: "BROKERAGE",
            name: "토스 ETF",
            scheduledPayDate: "2026-12-15",
            amount: { gross: 12100, net: 12100 },
          }),
          item({
            accountKind: "ISA",
            accountId: 2,
            name: "지난 ETF",
            scheduledPayDate: "2026-12-02",
            amount: { gross: 3300, net: 3300 },
          }),
          item({
            accountKind: "ISA",
            accountId: 2,
            symbol: "0000B0",
            name: "다음 ETF",
            scheduledPayDate: "2026-12-20",
            amount: { gross: 8000, net: 8000 },
          }),
        ],
      },
    ];
    server.use(dashboardServes(dashboardResponse({ months: announced })));
    renderDashboard();

    fireEvent.click(await screen.findByRole("button", { name: "12월 내역" }));

    const detail = screen.getByRole("region", { name: "12월 배당 내역" });
    expect(within(detail).getByRole("listitem", { name: "토스 ETF 12/15 예정 12,100원" })).toBeInTheDocument();
    expect(within(detail).getByRole("listitem", { name: "지난 ETF 확인 대기 3,300원" })).toBeInTheDocument();
    expect(within(detail).getByRole("listitem", { name: "다음 ETF 12/20 예정 8,000원" })).toBeInTheDocument();
  });

  it("받은 몫과 추정이 섞인 달은 받은 합계와 더 들어올 추정을 함께 보인다", async () => {
    const mixed: Schemas["MonthBar"][] = [
      {
        month: 12,
        segments: [
          { accountKind: "BROKERAGE", actual: true, amount: { gross: 40000, net: 34000 } },
          { accountKind: "ISA", actual: false, amount: { gross: 30000, net: 30000 } },
        ],
        items: [
          item({
            accountKind: "BROKERAGE",
            paidDate: "2026-12-01",
            actual: true,
            amount: { gross: 40000, net: 34000 },
          }),
          item({ accountKind: "ISA", accountId: 2, amount: { gross: 30000, net: 30000 } }),
        ],
      },
    ];
    server.use(dashboardServes(dashboardResponse({ months: mixed })));
    renderDashboard();

    fireEvent.click(await screen.findByRole("button", { name: "12월 내역" }));

    const detail = screen.getByRole("region", { name: "12월 배당 내역" });
    expect(within(detail).getByText("받음 40,000원 · 추정 30,000원 더 들어올 예정")).toBeInTheDocument();
  });

  it("세후 모드면 내역 금액이 세후다", async () => {
    server.use(dashboardServes(dashboardResponse({ months })));
    renderDashboard();
    fireEvent.click(await screen.findByRole("button", { name: "12월 내역" }));

    fireEvent.click(screen.getByRole("button", { name: "세후" }));

    const detail = screen.getByRole("region", { name: "12월 배당 내역" });
    expect(
      within(detail).getByRole("listitem", { name: "KODEX 200커버드콜액티브 추정 132,000원" }),
    ).toBeInTheDocument();
  });

  it("배당이 없는 달을 누르면 없다고 보인다", async () => {
    server.use(dashboardServes(dashboardResponse({ months })));
    renderDashboard();

    fireEvent.click(await screen.findByRole("button", { name: "3월 내역" }));

    const detail = screen.getByRole("region", { name: "3월 배당 내역" });
    expect(within(detail).getByText("이 달 배당이 없습니다.")).toBeInTheDocument();
  });
});

import { fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { signedIn } from "@/test/auth";
import {
  accountsServe,
  dashboardResponse,
  dashboardServes,
  holdingRow,
  noTaxAccounts,
  taxCardsServe,
} from "@/test/dashboard";
import { renderDashboard } from "@/test/renderDashboard";
import { server } from "@/test/server";

const NOW = new Date("2026-12-02T09:00:00+09:00");

beforeEach(() => {
  vi.setSystemTime(NOW);
  server.use(signedIn(), dashboardServes(dashboardResponse()), taxCardsServe(noTaxAccounts), accountsServe([]));
});

afterEach(() => {
  vi.useRealTimers();
});

const paidHolding = holdingRow({
  accountKind: "BROKERAGE",
  symbol: "X7",
  name: "가상 달러 배당",
  currency: "USD",
  perShare: 0.36,
  lastPaidDate: "2026-11-14",
  lastPaid: { gross: 12000, net: 10200 },
  nextPayMonth: 2,
});

describe("종목 목록", () => {
  it("배당 정보가 없는 종목은 '배당 정보 필요'를 보이고 계좌 관리의 그 종목으로 잇는다", async () => {
    const holdings = [
      holdingRow({
        accountId: 3,
        accountKind: "ISA",
        symbol: "X1",
        name: "가상 정보 없는 종목",
        perShare: null,
        profileSource: null,
        needsDividendInfo: true,
      }),
    ];
    server.use(dashboardServes(dashboardResponse({ holdings })));

    renderDashboard();

    expect(await screen.findByRole("link", { name: "배당 정보 필요" })).toHaveAttribute(
      "href",
      "/accounts?account=3&symbol=X1",
    );
  });

  it("종목마다 자동 추정인지 수동 입력인지 보인다", async () => {
    const holdings = [
      holdingRow({ accountId: 1, accountKind: "BROKERAGE", symbol: "X2", name: "가상 자동", profileSource: "AUTO" }),
      holdingRow({ accountId: 2, accountKind: "ISA", symbol: "X3", name: "가상 수동", profileSource: "MANUAL" }),
    ];
    server.use(dashboardServes(dashboardResponse({ holdings })));

    renderDashboard();

    const auto = await screen.findByRole("listitem", { name: "가상 자동 토스" });
    expect(within(auto).getByText("자동 추정")).toBeInTheDocument();
    expect(within(auto).queryByText("수동 입력")).not.toBeInTheDocument();
    const manual = screen.getByRole("listitem", { name: "가상 수동 ISA" });
    expect(within(manual).getByText("수동 입력")).toBeInTheDocument();
    expect(within(manual).queryByText("자동 추정")).not.toBeInTheDocument();
  });

  it("종목마다 최근 지급일·금액, 추정 주당 배당, 다음 지급 월을 보인다", async () => {
    server.use(dashboardServes(dashboardResponse({ holdings: [paidHolding] })));

    renderDashboard();

    const item = await screen.findByRole("listitem", { name: "가상 달러 배당 토스" });
    expect(within(item).getByText("2026-11-14 12,000원")).toBeInTheDocument();
    expect(within(item).getByText("0.36 USD")).toBeInTheDocument();
    expect(within(item).getByText("2월")).toBeInTheDocument();
  });

  it("세후 모드면 최근 지급 금액이 세후 금액이다", async () => {
    server.use(dashboardServes(dashboardResponse({ holdings: [paidHolding] })));
    renderDashboard();
    const item = await screen.findByRole("listitem", { name: "가상 달러 배당 토스" });

    fireEvent.click(screen.getByRole("button", { name: "세후" }));

    expect(within(item).getByText("2026-11-14 10,200원")).toBeInTheDocument();
  });
});

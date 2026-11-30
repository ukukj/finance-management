import { fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { components } from "@/api/schema.gen";
import { signedIn } from "@/test/auth";
import { accountsServe, dashboardResponse, dashboardServes, noTaxAccounts, taxCardsServe } from "@/test/dashboard";
import { renderDashboard } from "@/test/renderDashboard";
import { server } from "@/test/server";

type Schemas = components["schemas"];

const NOW = new Date("2026-12-02T09:00:00+09:00");

const months: Schemas["MonthBar"][] = [
  { month: 11, segments: [{ accountKind: "ISA", actual: true, amount: { gross: 30000, net: 30000 } }] },
  { month: 12, segments: [{ accountKind: "BROKERAGE", actual: false, amount: { gross: 156000, net: 132000 } }] },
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

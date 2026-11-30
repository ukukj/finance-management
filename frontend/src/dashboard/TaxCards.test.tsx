import { screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { signedIn } from "@/test/auth";
import {
  accountsServe,
  dashboardResponse,
  dashboardServes,
  isaOk,
  noAccountCard,
  noTaxAccounts,
  pensionOk,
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

describe("절세 카드", () => {
  it("연금저축 카드는 올해 납입액과 세액공제 한도, 12월 31일까지 남은 일수, 달마다 넣을 금액을 보인다", async () => {
    server.use(taxCardsServe({ pension: pensionOk, isa: noAccountCard }));

    renderDashboard();

    const card = await screen.findByRole("group", { name: "연금저축" });
    expect(within(card).getByText("올해 납입 4,200,000원 / 세액공제 한도 6,000,000원")).toBeInTheDocument();
    expect(within(card).getByText("12월 31일까지 29일")).toBeInTheDocument();
    expect(within(card).getByText("월 1,800,000원씩")).toBeInTheDocument();
  });

  it("ISA 카드는 올해 납입 가능액 대비 납입액, 만기일, 연금 이전 마감일을 보인다", async () => {
    server.use(taxCardsServe({ pension: noAccountCard, isa: isaOk }));

    renderDashboard();

    const card = await screen.findByRole("group", { name: "ISA" });
    expect(within(card).getByText("올해 납입 12,000,000원 / 납입 가능 20,000,000원")).toBeInTheDocument();
    expect(within(card).getByText("만기 2029-03-14")).toBeInTheDocument();
    expect(within(card).getByText("연금 이전 마감 2029-05-13")).toBeInTheDocument();
  });

  it("세법 값이 없으면 '2027년 세법 값 없음'을 보인다", async () => {
    server.use(
      taxCardsServe({
        pension: { status: "RULES_MISSING", accountId: 2, figures: null, missingRuleYear: 2027 },
        isa: isaOk,
      }),
    );

    renderDashboard();

    const card = await screen.findByRole("group", { name: "연금저축" });
    expect(within(card).getByText("2027년 세법 값 없음")).toBeInTheDocument();
  });

  it("절세 계좌가 없으면 '계좌 추가'로 잇는다", async () => {
    server.use(taxCardsServe({ pension: pensionOk, isa: noAccountCard }));

    renderDashboard();

    const card = await screen.findByRole("group", { name: "ISA" });
    expect(within(card).getByRole("link", { name: "계좌 추가" })).toHaveAttribute("href", "/accounts");
  });

  it("절세 카드를 받지 못하면 불러오지 못했다고 알린다", async () => {
    server.use(http.get("/api/tax-cards", () => HttpResponse.error()));

    renderDashboard();

    expect(await screen.findByText("절세 카드를 불러오지 못했습니다.")).toBeInTheDocument();
  });
});

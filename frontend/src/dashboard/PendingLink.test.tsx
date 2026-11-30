import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiContext } from "@/api/ApiContext";
import { createApi } from "@/api/client";
import type { components } from "@/api/schema.gen";
import { createAuthSession } from "@/auth/session";
import { type PendingDividend, usePendingDividends } from "@/mirae/usePendingDividends";
import { signedIn } from "@/test/auth";
import {
  accountsServe,
  dashboardResponse,
  dashboardServes,
  noTaxAccounts,
  pendingServes,
  taxCardsServe,
} from "@/test/dashboard";
import { renderDashboard } from "@/test/renderDashboard";
import { server } from "@/test/server";

import { PendingLink } from "./PendingLink";

type Schemas = components["schemas"];

const NOW = new Date("2026-12-02T09:00:00+09:00");

beforeEach(() => {
  vi.setSystemTime(NOW);
  server.use(signedIn(), dashboardServes(dashboardResponse()), taxCardsServe(noTaxAccounts), accountsServe([]));
});

afterEach(() => {
  vi.useRealTimers();
});

const tossAccount: Schemas["AccountView"] = {
  id: 1,
  kind: "BROKERAGE",
  broker: "TOSS",
  name: "일반 계좌",
  priorContributionTotal: 0,
};
const isaAccount: Schemas["AccountView"] = {
  id: 2,
  kind: "ISA",
  broker: "MIRAE",
  name: "ISA 계좌",
  priorContributionTotal: 0,
};
const pensionAccount: Schemas["AccountView"] = {
  id: 3,
  kind: "PENSION_SAVINGS",
  broker: "MIRAE",
  name: "연금 계좌",
  priorContributionTotal: 0,
};

const isaPending: Schemas["PendingDividendView"][] = [
  { symbol: "X1", month: "2026-11", expectedKrw: 21000 },
  { symbol: "X1", month: "2026-12", expectedKrw: 21000 },
];
const pensionPending: Schemas["PendingDividendView"][] = [{ symbol: "X2", month: "2026-12", expectedKrw: 8000 }];

const isaItem: PendingDividend = {
  accountId: 2,
  accountKind: "ISA",
  symbol: "X1",
  month: "2026-12",
  expectedKrw: 21000,
  payDate: null,
};

function serverError() {
  return HttpResponse.json(
    { type: "about:blank", title: "Internal Server Error", status: 500 },
    { status: 500, headers: { "Content-Type": "application/problem+json" } },
  );
}

function gate() {
  let open: () => void = () => undefined;
  const opened = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { open, opened };
}

function renderPendingLink(pending: Parameters<typeof PendingLink>[0]["pending"]) {
  render(
    <MemoryRouter>
      <PendingLink pending={pending} />
    </MemoryRouter>,
  );
}

function renderWithApi(ui: ReactNode) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ApiContext value={createApi(createAuthSession())}>
        <MemoryRouter>{ui}</MemoryRouter>
      </ApiContext>
    </QueryClientProvider>,
  );
}

function PendingLinkWithReceivedCount() {
  const pending = usePendingDividends();
  return (
    <>
      <output aria-label="받은 확인 대기 수">{pending.items.length}</output>
      <PendingLink pending={pending} />
    </>
  );
}

describe("미래에셋 확인 대기 줄", () => {
  it("미래에셋 계좌들의 확인 대기 건수를 합쳐 보이고 토스 계좌의 확인 대기는 요청하지 않는다", async () => {
    const tossPendingRequests = vi.fn(() => HttpResponse.json([]));
    server.use(
      accountsServe([tossAccount, isaAccount, pensionAccount]),
      pendingServes(2, isaPending),
      pendingServes(3, pensionPending),
      http.get("/api/accounts/1/pending-dividends", tossPendingRequests),
    );

    renderDashboard();

    expect(await screen.findByRole("link", { name: "미래에셋 확인 대기 3건" })).toBeInTheDocument();
    expect(tossPendingRequests).not.toHaveBeenCalled();
  });

  it("미래에셋 확인 대기를 불러오지 못하면 0건처럼 숨기지 않고 실패 문구를 보인다", async () => {
    server.use(
      accountsServe([isaAccount, pensionAccount]),
      pendingServes(2, isaPending),
      http.get("/api/accounts/3/pending-dividends", serverError),
    );

    renderDashboard();

    expect(await screen.findByText("미래에셋 확인 대기를 불러오지 못했습니다.")).toBeInTheDocument();
    expect(screen.queryByText("미래에셋 확인 대기 2건")).not.toBeInTheDocument();
  });

  it("계좌 목록을 불러오지 못하면 확인 대기 실패 문구를 보인다", async () => {
    server.use(http.get("/api/accounts", serverError));

    renderDashboard();

    expect(await screen.findByText("미래에셋 확인 대기를 불러오지 못했습니다.")).toBeInTheDocument();
  });

  it("확인 대기를 다 받기 전에는 건수를 보이지 않는다", async () => {
    const pensionResponse = gate();
    server.use(
      accountsServe([isaAccount, pensionAccount]),
      pendingServes(2, isaPending),
      http.get("/api/accounts/3/pending-dividends", async () => {
        await pensionResponse.opened;
        return HttpResponse.json(pensionPending);
      }),
    );
    renderWithApi(<PendingLinkWithReceivedCount />);
    await waitFor(() => {
      expect(screen.getByRole("status", { name: "받은 확인 대기 수" })).toHaveTextContent(/^2$/);
    });

    expect(screen.queryByText(/미래에셋 확인 대기/)).not.toBeInTheDocument();
    pensionResponse.open();
    expect(await screen.findByRole("link", { name: "미래에셋 확인 대기 3건" })).toBeInTheDocument();
  });

  it("확인 대기가 0건이면 줄이 없다", () => {
    renderPendingLink({ items: [], isLoading: false, isError: false });

    expect(screen.queryByText(/미래에셋 확인 대기/)).not.toBeInTheDocument();
  });

  it("확인 대기 줄은 입력 화면으로 잇는다", () => {
    renderPendingLink({ items: [isaItem, { ...isaItem, month: "2026-11" }], isLoading: false, isError: false });

    expect(screen.getByRole("link", { name: "미래에셋 확인 대기 2건" })).toHaveAttribute("href", "/input");
  });
});

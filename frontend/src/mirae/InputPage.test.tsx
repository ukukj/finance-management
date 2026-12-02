import { onlineManager } from "@tanstack/react-query";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";

import { signedIn } from "@/test/auth";
import { accountsServe, dashboardResponse, dashboardServes, pendingServes } from "@/test/dashboard";
import {
  apiError,
  created,
  holdingsServe,
  isaAccount,
  ledgerEntriesServe,
  pensionAccount,
  sameDayDeposits,
  serverError,
  tossAccount,
} from "@/test/mirae";
import { renderInputPage } from "@/test/renderInputPage";
import { server } from "@/test/server";

const NOW = new Date("2026-12-02T09:00:00+09:00");

beforeEach(() => {
  vi.setSystemTime(NOW);
  server.use(
    signedIn(),
    accountsServe([isaAccount, pensionAccount]),
    dashboardServes(dashboardResponse()),
    pendingServes(2, []),
    pendingServes(3, []),
    ledgerEntriesServe(2, []),
    ledgerEntriesServe(3, []),
  );
});

afterEach(() => {
  vi.useRealTimers();
});

function goOffline() {
  Object.defineProperty(navigator, "onLine", { configurable: true, get: () => false });
  onTestFinished(() => {
    Reflect.deleteProperty(navigator, "onLine");
    onlineManager.setOnline(true);
  });
  fireEvent(window, new Event("offline"));
}

async function choose(combobox: string, option: string) {
  fireEvent.click(screen.getByRole("combobox", { name: combobox }));
  const item = await screen.findByRole("option", { name: option });
  fireEvent.pointerDown(item);
  fireEvent.click(item);
}

function recentList() {
  return within(screen.getByRole("region", { name: "최근 기록" }));
}

async function findRecentEntry(name: string) {
  return within(await screen.findByRole("region", { name: "최근 기록" })).findByRole("listitem", { name });
}

describe("미래에셋 입력 화면", () => {
  it("+ 납입은 계좌·날짜·금액으로 저장하고 400 이면 fields 를 입력칸 옆에 보인다", async () => {
    const posted: unknown[] = [];
    server.use(
      http.post("/api/accounts/3/deposits", async ({ request }) => {
        posted.push(await request.json());
        return apiError(400, {
          code: "INVALID_REQUEST",
          message: "요청 값이 올바르지 않음",
          fields: { amount: "0보다 커야 합니다" },
        });
      }),
    );
    renderInputPage();
    fireEvent.click(await screen.findByRole("button", { name: "+ 납입" }));
    const dialog = await screen.findByRole("dialog", { name: "납입" });

    await choose("계좌", "연금저축 · 가상 연금");
    fireEvent.change(within(dialog).getByLabelText("금액"), { target: { value: "0" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "저장" }));

    expect(await within(dialog).findByText("0보다 커야 합니다")).toBeInTheDocument();
    expect(within(dialog).getByLabelText("금액")).toHaveAccessibleDescription("0보다 커야 합니다");
    expect(posted).toEqual([{ date: "2026-12-02", amount: 0 }]);
  });

  it("+ 납입을 저장하면 창을 닫고 최근 기록에 그 납입을 보인다", async () => {
    server.use(
      http.get("/api/accounts/3/ledger-entries", () => HttpResponse.json([]), { once: true }),
      ledgerEntriesServe(3, [{ id: 31, type: "DEPOSIT", date: "2026-12-02", amount: 300000 }]),
      http.post("/api/accounts/3/deposits", () => created(31)),
    );
    renderInputPage();
    fireEvent.click(await screen.findByRole("button", { name: "+ 납입" }));
    const dialog = await screen.findByRole("dialog", { name: "납입" });

    await choose("계좌", "연금저축 · 가상 연금");
    fireEvent.change(within(dialog).getByLabelText("금액"), { target: { value: "300000" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "저장" }));

    expect(await findRecentEntry("2026-12-02 연금저축 납입 300,000원")).toBeInTheDocument();
    expect(screen.queryByRole("dialog", { name: "납입" })).not.toBeInTheDocument();
  });

  it("+ 납입 금액을 입력하면 한글 단위 미리보기를 입력칸 아래에 보인다", async () => {
    renderInputPage();
    fireEvent.click(await screen.findByRole("button", { name: "+ 납입" }));
    const dialog = await screen.findByRole("dialog", { name: "납입" });

    fireEvent.change(within(dialog).getByLabelText("금액"), { target: { value: "1234567" } });

    expect(within(dialog).getByText("123만 4,567원")).toBeInTheDocument();
  });

  it("+ 예정에 없던 배당 금액을 입력하면 한글 단위 미리보기를 보인다", async () => {
    server.use(holdingsServe(2, []), holdingsServe(3, []));
    renderInputPage();
    fireEvent.click(await screen.findByRole("button", { name: "+ 예정에 없던 배당" }));
    const dialog = await screen.findByRole("dialog", { name: "예정에 없던 배당" });

    fireEvent.change(within(dialog).getByLabelText("금액"), { target: { value: "52000" } });

    expect(within(dialog).getByText("5만 2,000원")).toBeInTheDocument();
  });

  it("+ 예정에 없던 배당은 그 계좌 보유 종목 중에서 고른다", async () => {
    const posted: unknown[] = [];
    server.use(
      holdingsServe(2, [{ symbol: "X1", name: "가상배당A", quantity: 100, currency: "KRW", profile: null }]),
      holdingsServe(3, [{ symbol: "X2", name: "가상배당B", quantity: 40, currency: "KRW", profile: null }]),
      http.post("/api/accounts/3/dividends", async ({ request }) => {
        posted.push(await request.json());
        return created(32);
      }),
    );
    renderInputPage();
    fireEvent.click(await screen.findByRole("button", { name: "+ 예정에 없던 배당" }));
    const dialog = await screen.findByRole("dialog", { name: "예정에 없던 배당" });

    await choose("계좌", "연금저축 · 가상 연금");
    fireEvent.click(within(dialog).getByRole("combobox", { name: "종목" }));

    expect(await screen.findByRole("option", { name: "가상배당B" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "가상배당A" })).not.toBeInTheDocument();
    fireEvent.pointerDown(screen.getByRole("option", { name: "가상배당B" }));
    fireEvent.click(screen.getByRole("option", { name: "가상배당B" }));
    fireEvent.change(within(dialog).getByLabelText("금액"), { target: { value: "5000" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "저장" }));
    await waitFor(() => {
      expect(posted).toEqual([{ symbol: "X2", date: "2026-12-02", amount: 5000 }]);
    });
  });

  it("최근 기록은 미래에셋 계좌들을 합쳐 최신순이고 지우기 전에 확인을 받는다", async () => {
    const deleted: unknown[] = [];
    server.use(
      ledgerEntriesServe(2, [
        { id: 9, type: "DIVIDEND", symbol: "X1", date: "2026-11-28", amount: 21000 },
        { id: 8, type: "DEPOSIT", date: "2026-11-05", amount: 500000 },
      ]),
      ledgerEntriesServe(3, [
        { id: 12, type: "DEPOSIT", date: "2026-12-01", amount: 300000 },
        { id: 11, type: "DIVIDEND", symbol: "X2", date: "2026-11-28", amount: 8000 },
      ]),
      http.delete("/api/ledger-entries/:id", ({ params }) => {
        deleted.push(params.id);
        return new HttpResponse(null, { status: 204 });
      }),
    );
    renderInputPage();
    const target = await findRecentEntry("2026-11-05 ISA 납입 500,000원");

    const rows = recentList().getAllByRole("listitem");
    expect(rows).toHaveLength(4);
    expect(rows[0]).toHaveAccessibleName("2026-12-01 연금저축 납입 300,000원");
    expect(rows[1]).toHaveAccessibleName("2026-11-28 연금저축 배당 X2 8,000원");
    expect(rows[2]).toHaveAccessibleName("2026-11-28 ISA 배당 X1 21,000원");
    expect(rows[3]).toHaveAccessibleName("2026-11-05 ISA 납입 500,000원");
    fireEvent.click(within(target).getByRole("button", { name: "지우기" }));
    fireEvent.click(
      within(await screen.findByRole("dialog", { name: "이 기록을 지울까요?" })).getByRole("button", { name: "취소" }),
    );
    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "이 기록을 지울까요?" })).not.toBeInTheDocument();
    });
    expect(deleted).toEqual([]);
    fireEvent.click(within(target).getByRole("button", { name: "지우기" }));
    fireEvent.click(
      within(await screen.findByRole("dialog", { name: "이 기록을 지울까요?" })).getByRole("button", {
        name: "지우기",
      }),
    );
    await waitFor(() => {
      expect(deleted).toEqual(["8"]);
    });
  });

  it("배당 기록을 지우면 그 종목의 지금 주당 분배금·지급 월과 고치기를 보인다", async () => {
    server.use(
      ledgerEntriesServe(2, [{ id: 11, type: "DIVIDEND", symbol: "X1", date: "2026-11-28", amount: 21000 }]),
      holdingsServe(2, [
        {
          symbol: "X1",
          name: "가상배당A",
          quantity: 100,
          currency: "KRW",
          profile: { perShare: 1250, currency: "KRW", payMonths: [1, 4, 7, 10], source: "MANUAL" },
        },
      ]),
      http.delete("/api/ledger-entries/11", () => new HttpResponse(null, { status: 204 })),
    );
    renderInputPage();
    const target = await findRecentEntry("2026-11-28 ISA 배당 X1 21,000원");

    fireEvent.click(within(target).getByRole("button", { name: "지우기" }));
    fireEvent.click(
      within(await screen.findByRole("dialog", { name: "이 기록을 지울까요?" })).getByRole("button", {
        name: "지우기",
      }),
    );

    expect(
      await screen.findByText(
        "가상배당A의 지금 주당 분배금은 1,250원, 지급 월은 1·4·7·10월입니다. 지운 기록 때문에 달라졌다면 고쳐 주세요.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "고치기" })).toHaveAttribute("href", "/accounts?account=2&symbol=X1");
  });

  it("최근 기록을 불러오지 못하면 불러오는 중 대신 실패 문구를 보인다", async () => {
    server.use(http.get("/api/accounts/3/ledger-entries", serverError));

    renderInputPage();

    expect(await screen.findByText("최근 기록을 불러오지 못했습니다.")).toBeInTheDocument();
    expect(recentList().queryByText("불러오는 중")).not.toBeInTheDocument();
  });

  it("더 보기를 누르면 더 많은 기록을 요청해 더 오래된 기록까지 보인다", async () => {
    const limits: unknown[] = [];
    server.use(
      http.get(
        "/api/accounts/2/ledger-entries",
        ({ request }) => {
          limits.push(new URL(request.url).searchParams.get("limit"));
          return HttpResponse.json(sameDayDeposits(20, "2026-11-20"));
        },
        { once: true },
      ),
      http.get("/api/accounts/2/ledger-entries", ({ request }) => {
        limits.push(new URL(request.url).searchParams.get("limit"));
        return HttpResponse.json([
          ...sameDayDeposits(20, "2026-11-20"),
          { id: 7, type: "DEPOSIT", date: "2026-10-01", amount: 777000 },
        ]);
      }),
    );
    renderInputPage();
    fireEvent.click(await screen.findByRole("button", { name: "더 보기" }));

    expect(await findRecentEntry("2026-10-01 ISA 납입 777,000원")).toBeInTheDocument();
    expect(limits).toEqual(["20", "40"]);
  });

  it("계좌별 기록을 합치면 최신 20건까지만 보이고 그보다 오래된 기록은 더 보기로 넘긴다", async () => {
    server.use(
      ledgerEntriesServe(2, sameDayDeposits(20, "2026-11-20")),
      ledgerEntriesServe(3, [
        { id: 8, type: "DEPOSIT", date: "2026-12-01", amount: 300000 },
        { id: 7, type: "DEPOSIT", date: "2026-10-01", amount: 777000 },
      ]),
    );
    renderInputPage();

    await findRecentEntry("2026-12-01 연금저축 납입 300,000원");

    await waitFor(() => {
      expect(recentList().getAllByRole("listitem")).toHaveLength(20);
    });
    expect(
      recentList().queryByRole("listitem", { name: "2026-10-01 연금저축 납입 777,000원" }),
    ).not.toBeInTheDocument();
    expect(recentList().getByRole("button", { name: "더 보기" })).toBeInTheDocument();
  });

  it("오프라인이면 받은 내용을 보이고 '오프라인'과 함께 쓰기 버튼을 모두 막는다", async () => {
    server.use(
      pendingServes(2, [{ symbol: "X1", month: "2026-12", expectedKrw: 21000 }]),
      ledgerEntriesServe(2, [{ id: 10, type: "DEPOSIT", date: "2026-11-05", amount: 500000 }]),
    );
    renderInputPage();
    const entry = await findRecentEntry("2026-11-05 ISA 납입 500,000원");
    await screen.findByRole("button", { name: "입금됨" });

    goOffline();

    expect(screen.getByText("오프라인")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "입금됨" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "모두 입금됨" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "+ 납입" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "+ 예정에 없던 배당" })).toBeDisabled();
    expect(within(entry).getByRole("button", { name: "지우기" })).toBeDisabled();
  });

  it("미래에셋 계좌가 없으면 확인 대기 대신 계좌 추가 안내를 보인다", async () => {
    server.use(accountsServe([tossAccount]));

    renderInputPage();

    expect(await screen.findByRole("link", { name: "계좌 추가" })).toHaveAttribute("href", "/accounts");
    expect(screen.queryByRole("button", { name: "+ 납입" })).not.toBeInTheDocument();
    expect(screen.queryByText("확인할 입금이 없습니다.")).not.toBeInTheDocument();
  });
});

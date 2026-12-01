import { onlineManager } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";

import type { components } from "@/api/schema.gen";
import { App } from "@/app/App";
import { PERSIST_KEY } from "@/app/queryClient";
import { routes } from "@/app/routes";
import { createAuthSession } from "@/auth/session";
import { accessTokenIssued, refreshRejected } from "@/test/auth";
import {
  accountsServe,
  dashboardResponse,
  dashboardServes,
  noTaxAccounts,
  syncedRecently,
  taxCardsServe,
} from "@/test/dashboard";
import { server } from "@/test/server";

type Schemas = components["schemas"];

const NOW = new Date("2026-12-02T09:00:00+09:00");

beforeEach(() => {
  vi.setSystemTime(NOW);
  server.use(taxCardsServe(noTaxAccounts), accountsServe([]));
});

afterEach(() => {
  vi.useRealTimers();
});

function renderApp() {
  return render(
    <MemoryRouter initialEntries={[routes.dashboard]}>
      <App session={createAuthSession()} />
    </MemoryRouter>,
  );
}

function signedIn() {
  return http.post("/api/auth/refresh", () => accessTokenIssued("t1"));
}

function figure(label: string) {
  return screen.getByRole("group", { name: label });
}

function goOffline() {
  Object.defineProperty(navigator, "onLine", { configurable: true, get: () => false });
  onTestFinished(() => {
    Reflect.deleteProperty(navigator, "onLine");
    onlineManager.setOnline(true);
  });
  fireEvent(window, new Event("offline"));
}

async function openAndPersistThenClose() {
  const view = renderApp();
  await screen.findByText("1,284,000원");
  await waitFor(() => {
    expect(localStorage.getItem(PERSIST_KEY)).toContain("1284000");
  });
  view.unmount();
}

function storedCopy(): Record<string, unknown> {
  const stored = localStorage.getItem(PERSIST_KEY);
  if (stored === null) {
    throw new Error("기기 저장본이 없습니다.");
  }
  return JSON.parse(stored) as Record<string, unknown>;
}

function gate() {
  let open: () => void = () => undefined;
  const opened = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { open, opened };
}

async function passTime(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

function syncAccepted() {
  return http.post("/api/sync", () => new HttpResponse(null, { status: 202 }));
}

function latestSync(view: Schemas["SyncStatusView"], options?: { once: boolean }) {
  return http.get("/api/sync/latest", () => HttpResponse.json(view), options);
}

async function openMenu() {
  fireEvent.click(screen.getByRole("button", { name: "메뉴" }));
  return screen.findByRole("menu");
}

describe("현황 화면 숫자와 동기화 줄", () => {
  it("숫자 3개, 쓸 수 있는 돈·묶인 돈, 마지막 동기화 시각을 보이고 예상 숫자에만 '추정'을 붙인다", async () => {
    server.use(signedIn(), dashboardServes(dashboardResponse({ sync: syncedRecently })));

    renderApp();

    await screen.findByText("1,284,000원");
    expect(within(figure("올해 받은 배당")).getByText("1,284,000원")).toBeInTheDocument();
    expect(within(figure("올해 받은 배당")).queryByText("추정")).not.toBeInTheDocument();
    expect(within(figure("다음 달 예상")).getByText("212,000원")).toBeInTheDocument();
    expect(within(figure("다음 달 예상")).getByText("추정")).toBeInTheDocument();
    expect(within(figure("올해 총합 예상")).getByText("1,496,000원")).toBeInTheDocument();
    expect(within(figure("올해 총합 예상")).getByText("추정")).toBeInTheDocument();
    expect(within(figure("쓸 수 있는 돈")).getByText("904,000원")).toBeInTheDocument();
    expect(within(figure("쓸 수 있는 돈")).queryByText("추정")).not.toBeInTheDocument();
    expect(within(figure("묶인 돈")).getByText("380,000원")).toBeInTheDocument();
    expect(within(figure("묶인 돈")).queryByText("추정")).not.toBeInTheDocument();
    expect(screen.getByText("마지막 동기화 12월 2일 04:10")).toBeInTheDocument();
  });

  it("세후로 바꾸면 숫자가 세후 값이 되고 다시 열어도 세후다", async () => {
    server.use(signedIn(), dashboardServes(dashboardResponse()));
    const first = renderApp();
    await screen.findByText("1,284,000원");

    fireEvent.click(screen.getByRole("button", { name: "세후" }));

    expect(within(figure("올해 받은 배당")).getByText("1,087,000원")).toBeInTheDocument();
    expect(within(figure("다음 달 예상")).getByText("180,000원")).toBeInTheDocument();
    expect(within(figure("올해 총합 예상")).getByText("1,267,000원")).toBeInTheDocument();
    expect(within(figure("쓸 수 있는 돈")).getByText("765,000원")).toBeInTheDocument();
    expect(within(figure("묶인 돈")).getByText("322,000원")).toBeInTheDocument();
    first.unmount();
    renderApp();
    expect(await screen.findByText("1,087,000원")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "세후" })).toHaveAttribute("aria-pressed", "true");
  });
});

describe("월초 줄", () => {
  it("이번 달에 토스 예상 몫이 있으면 합계·계좌별 금액과 동기화 안내를 보인다", async () => {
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
    server.use(signedIn(), dashboardServes(dashboardResponse({ months })));

    renderApp();

    const line = await screen.findByRole("region", { name: "이번 달 아직 안 들어온 배당" });
    expect(within(line).getByText("186,000원")).toBeInTheDocument();
    expect(within(line).getByText("추정")).toBeInTheDocument();
    expect(within(line).getByText("토스 156,000원")).toBeInTheDocument();
    expect(within(line).getByText("ISA 30,000원")).toBeInTheDocument();
    expect(
      within(line).getByText("토스는 새벽에만 자동으로 가져옵니다. 오늘 들어온 배당은 '지금 동기화'를 눌러 주세요."),
    ).toBeInTheDocument();
  });

  it("이번 달에 ISA 예상 몫만 있으면 줄은 보이고 동기화 안내는 없다", async () => {
    const months: Schemas["MonthBar"][] = [
      { month: 12, segments: [{ accountKind: "ISA", actual: false, amount: { gross: 30000, net: 30000 } }], items: [] },
    ];
    server.use(signedIn(), dashboardServes(dashboardResponse({ months })));

    renderApp();

    const line = await screen.findByRole("region", { name: "이번 달 아직 안 들어온 배당" });
    expect(within(line).getByText("ISA 30,000원")).toBeInTheDocument();
    expect(screen.queryByText(/토스는 새벽에만 자동으로 가져옵니다/)).not.toBeInTheDocument();
  });
});

describe("동기화 경고 배너", () => {
  it("동기화 기록이 FAILED 면 맨 위에 사유를 그대로 보인다", async () => {
    const sync = { ...syncedRecently, lastStatus: "FAILED" as const, lastFailureReason: "동기화 실패: 토스 키 없음" };
    server.use(signedIn(), dashboardServes(dashboardResponse({ sync })));

    renderApp();

    expect(await screen.findByRole("alert")).toHaveTextContent(/^동기화 실패: 토스 키 없음$/);
  });

  it("마지막 성공이 36시간 넘게 지났으면 오래됨 경고를 보인다", async () => {
    const sync = { ...syncedRecently, lastSucceededAt: "2026-11-30T20:59:00+09:00" };
    server.use(signedIn(), dashboardServes(dashboardResponse({ sync })));

    renderApp();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /^마지막 동기화가 36시간 넘게 지났습니다\. 숫자가 최신이 아닐 수 있습니다\.$/,
    );
  });

  it("성공한 적이 없으면 이력 없음 경고를 보인다", async () => {
    const sync = { lastSucceededAt: null, lastStatus: null, lastStartedAt: null, lastFailureReason: null };
    server.use(signedIn(), dashboardServes(dashboardResponse({ sync })));

    renderApp();

    expect(await screen.findByRole("alert")).toHaveTextContent(/^아직 동기화에 성공한 적이 없습니다\.$/);
  });
});

describe("오프라인과 서버 연결 실패", () => {
  it("오프라인이면 저장한 숫자와 '오프라인'을 보이고 지금 동기화·입력 버튼을 막는다", async () => {
    server.use(signedIn(), dashboardServes(dashboardResponse()));
    renderApp();
    await screen.findByText("1,284,000원");

    goOffline();

    expect(screen.getByText("오프라인")).toBeInTheDocument();
    expect(screen.getByText("오프라인이라 마지막으로 받은 숫자를 보여 줍니다.")).toBeInTheDocument();
    expect(within(figure("올해 받은 배당")).getByText("1,284,000원")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "지금 동기화" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "입력" })).toBeDisabled();
  });

  it("오프라인으로 앱을 열면 기기에 저장한 숫자와 '오프라인'을 보이고 지금 동기화·입력 버튼을 막는다", async () => {
    server.use(signedIn(), dashboardServes(dashboardResponse()));
    await openAndPersistThenClose();
    goOffline();
    server.use(
      http.post("/api/auth/refresh", () => HttpResponse.error()),
      http.get("/api/dashboard", () => HttpResponse.error()),
    );

    renderApp();

    expect(await screen.findByText("1,284,000원")).toBeInTheDocument();
    expect(screen.getByText("오프라인")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "지금 동기화" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "입력" })).toBeDisabled();
  });

  it("오프라인으로 앱을 열었는데 저장한 숫자가 없으면 보여 줄 숫자가 없다고 알린다", async () => {
    goOffline();
    server.use(
      http.post("/api/auth/refresh", () => HttpResponse.error()),
      http.get("/api/dashboard", () => HttpResponse.error()),
    );

    renderApp();

    expect(await screen.findByText("오프라인이라 보여 줄 숫자가 아직 없습니다.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "입력" })).toBeDisabled();
  });

  it("온라인인데 대시보드 요청이 실패하면 저장한 숫자와 서버 연결 실패 안내를 보인다", async () => {
    server.use(signedIn(), dashboardServes(dashboardResponse()));
    await openAndPersistThenClose();
    server.use(http.get("/api/dashboard", () => HttpResponse.error()));

    renderApp();

    expect(
      await screen.findByText("서버에 연결하지 못했습니다. 마지막으로 받은 숫자를 보여 줍니다."),
    ).toBeInTheDocument();
    expect(within(figure("올해 받은 배당")).getByText("1,284,000원")).toBeInTheDocument();
    expect(screen.queryByText("오프라인")).not.toBeInTheDocument();
  });

  it("앱을 열 때 재발급이 서버 오류(5xx)면 로그인 화면 대신 저장한 숫자를 보여 준다", async () => {
    server.use(signedIn(), dashboardServes(dashboardResponse()));
    await openAndPersistThenClose();
    server.use(
      http.post("/api/auth/refresh", () => new HttpResponse(null, { status: 502 })),
      http.get("/api/dashboard", () => new HttpResponse(null, { status: 502 })),
    );

    renderApp();

    expect(await screen.findByText("1,284,000원")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "로그인" })).not.toBeInTheDocument();
    expect(localStorage.getItem(PERSIST_KEY)).toContain("1284000");
  });
});

describe("기기 저장본", () => {
  it("기기 저장본에는 지금 API 문서의 해시를 버전으로 붙인다", async () => {
    server.use(signedIn(), dashboardServes(dashboardResponse()));

    await openAndPersistThenClose();

    expect(__API_CONTRACT_HASH__).toMatch(/^[0-9a-f]{64}$/);
    expect(storedCopy().buster).toBe(__API_CONTRACT_HASH__);
  });

  it("API 문서가 바뀐 뒤에는 이전에 저장한 데이터를 복원하지 않는다", async () => {
    server.use(signedIn(), dashboardServes(dashboardResponse()));
    await openAndPersistThenClose();
    localStorage.setItem(PERSIST_KEY, JSON.stringify({ ...storedCopy(), buster: "이전 API 문서의 해시" }));
    const response = gate();
    const dashboardRequests = vi.fn(async () => {
      await response.opened;
      return HttpResponse.json(
        dashboardResponse({ sync: { ...syncedRecently, lastSucceededAt: "2026-12-02T08:30:00+09:00" } }),
      );
    });
    server.use(http.get("/api/dashboard", dashboardRequests));

    renderApp();
    await waitFor(() => {
      expect(dashboardRequests).toHaveBeenCalledTimes(1);
    });

    expect(screen.queryByText("1,284,000원")).not.toBeInTheDocument();
    response.open();
    expect(await screen.findByText("마지막 동기화 12월 2일 08:30")).toBeInTheDocument();
  });

  it("서버가 오래 꺼져 재시도가 다 실패해도 기기에 저장한 대시보드 숫자는 남는다", async () => {
    server.use(signedIn(), dashboardServes(dashboardResponse()));
    await openAndPersistThenClose();
    server.use(
      http.post("/api/auth/refresh", () => new HttpResponse(null, { status: 502 })),
      http.get("/api/dashboard", () => new HttpResponse(null, { status: 502 })),
    );
    vi.useFakeTimers({ now: NOW, shouldAdvanceTime: true });
    renderApp();
    await screen.findByText("1,284,000원");

    await passTime(60_000);

    expect(localStorage.getItem(PERSIST_KEY)).toContain("1284000");
  });

  it("세션이 만료돼 로그인 화면으로 가면 기기에 저장한 대시보드 데이터를 지운다", async () => {
    server.use(signedIn(), dashboardServes(dashboardResponse()));
    await openAndPersistThenClose();
    server.use(http.post("/api/auth/refresh", () => refreshRejected()));
    const expired = renderApp();
    await screen.findByRole("button", { name: "로그인" });
    expired.unmount();
    goOffline();
    server.use(
      http.post("/api/auth/refresh", () => HttpResponse.error()),
      http.get("/api/dashboard", () => HttpResponse.error()),
    );

    renderApp();

    expect(await screen.findByText("오프라인이라 보여 줄 숫자가 아직 없습니다.")).toBeInTheDocument();
    expect(screen.queryByText("1,284,000원")).not.toBeInTheDocument();
  });
});

describe("지금 동기화", () => {
  it("지금 동기화를 누르면 끝날 때까지 진행 상태이고 끝나면 대시보드를 다시 받는다", async () => {
    const dashboardRequests = vi.fn(() => HttpResponse.json(dashboardResponse()));
    server.use(
      signedIn(),
      http.get("/api/dashboard", dashboardRequests),
      syncAccepted(),
      latestSync(
        { ...syncedRecently, lastStatus: "RUNNING", lastStartedAt: "2026-12-02T09:00:01+09:00" },
        { once: true },
      ),
      latestSync({ ...syncedRecently, lastStatus: "SUCCEEDED", lastStartedAt: "2026-12-02T09:00:01+09:00" }),
    );
    renderApp();
    await screen.findByText("1,284,000원");
    vi.useFakeTimers({ now: NOW });
    const syncButton = screen.getByRole("button", { name: "지금 동기화" });

    fireEvent.click(syncButton);
    await passTime(3_000);

    expect(syncButton).toHaveAttribute("aria-busy", "true");
    expect(syncButton).toBeDisabled();
    expect(dashboardRequests).toHaveBeenCalledTimes(1);
    await passTime(2_000);
    expect(syncButton).toHaveAttribute("aria-busy", "false");
    expect(dashboardRequests).toHaveBeenCalledTimes(2);
  });

  it("동기화가 FAILED 로 끝나면 사유를 배너로 보인다", async () => {
    server.use(
      signedIn(),
      dashboardServes(dashboardResponse()),
      syncAccepted(),
      latestSync({
        ...syncedRecently,
        lastStatus: "FAILED",
        lastStartedAt: "2026-12-02T09:00:01+09:00",
        lastFailureReason: "동기화 실패: 토스 응답 시간 초과",
      }),
    );
    renderApp();
    await screen.findByText("1,284,000원");
    vi.useFakeTimers({ now: NOW });

    fireEvent.click(screen.getByRole("button", { name: "지금 동기화" }));
    await passTime(3_000);

    expect(screen.getByRole("alert")).toHaveTextContent(/^동기화 실패: 토스 응답 시간 초과$/);
    expect(screen.getByRole("button", { name: "지금 동기화" })).toHaveAttribute("aria-busy", "false");
  });

  it("동기화가 120초 안에 끝나지 않으면 진행 상태를 풀고 배너도 다시 받기도 없다", async () => {
    const dashboardRequests = vi.fn(() => HttpResponse.json(dashboardResponse()));
    server.use(
      signedIn(),
      http.get("/api/dashboard", dashboardRequests),
      syncAccepted(),
      latestSync({ ...syncedRecently, lastStatus: "RUNNING", lastStartedAt: "2026-12-02T09:00:01+09:00" }),
    );
    renderApp();
    await screen.findByText("1,284,000원");
    vi.useFakeTimers({ now: NOW });
    const syncButton = screen.getByRole("button", { name: "지금 동기화" });

    fireEvent.click(syncButton);
    await passTime(118_000);

    expect(syncButton).toHaveAttribute("aria-busy", "true");
    await passTime(3_000);
    expect(syncButton).toHaveAttribute("aria-busy", "false");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(dashboardRequests).toHaveBeenCalledTimes(1);
  });

  it("동기화 요청이 거절되면 '동기화 실패' 배너를 보인다", async () => {
    server.use(
      signedIn(),
      dashboardServes(dashboardResponse()),
      http.post("/api/sync", () =>
        HttpResponse.json(
          { type: "about:blank", title: "Internal Server Error", status: 500 },
          { status: 500, headers: { "Content-Type": "application/problem+json" } },
        ),
      ),
    );
    renderApp();
    await screen.findByText("1,284,000원");

    fireEvent.click(screen.getByRole("button", { name: "지금 동기화" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/^동기화 실패$/);
    expect(screen.getByRole("button", { name: "지금 동기화" })).toHaveAttribute("aria-busy", "false");
  });
});

describe("⋯ 메뉴의 로그아웃", () => {
  it("로그아웃하면 기기에 저장한 대시보드 데이터를 지운다", async () => {
    server.use(
      signedIn(),
      dashboardServes(dashboardResponse()),
      http.post("/api/auth/logout", () => new HttpResponse(null, { status: 204 })),
    );
    const view = renderApp();
    await screen.findByText("1,284,000원");
    await waitFor(() => {
      expect(localStorage.getItem(PERSIST_KEY)).toContain("1284000");
    });

    const menu = await openMenu();
    fireEvent.click(within(menu).getByRole("menuitem", { name: "로그아웃" }));
    await screen.findByRole("button", { name: "로그인" });
    view.unmount();
    goOffline();
    server.use(
      http.post("/api/auth/refresh", () => HttpResponse.error()),
      http.get("/api/dashboard", () => HttpResponse.error()),
    );
    renderApp();

    expect(await screen.findByText("오프라인이라 보여 줄 숫자가 아직 없습니다.")).toBeInTheDocument();
    expect(screen.queryByText("1,284,000원")).not.toBeInTheDocument();
  });

  it("로그아웃이 실패하면 숫자를 그대로 두고 다시 시도하라고 알린다", async () => {
    server.use(
      signedIn(),
      dashboardServes(dashboardResponse()),
      http.post("/api/auth/logout", () => HttpResponse.error()),
    );
    renderApp();
    await screen.findByText("1,284,000원");

    const menu = await openMenu();
    fireEvent.click(within(menu).getByRole("menuitem", { name: "로그아웃" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /^로그아웃하지 못했습니다\. 연결을 확인하고 다시 시도해 주세요\.$/,
    );
    expect(within(figure("올해 받은 배당")).getByText("1,284,000원")).toBeInTheDocument();
  });

  it("계좌 관리는 계좌 관리 화면으로 잇는다", async () => {
    server.use(signedIn(), dashboardServes(dashboardResponse()));
    renderApp();
    await screen.findByText("1,284,000원");

    const menu = await openMenu();

    expect(within(menu).getByRole("menuitem", { name: "계좌 관리" })).toHaveAttribute("href", "/accounts");
  });

  it("관심종목은 관심종목 화면으로 잇는다", async () => {
    server.use(signedIn(), dashboardServes(dashboardResponse()));
    renderApp();
    await screen.findByText("1,284,000원");

    const menu = await openMenu();

    expect(within(menu).getByRole("menuitem", { name: "관심종목" })).toHaveAttribute("href", "/watchlist");
  });
});

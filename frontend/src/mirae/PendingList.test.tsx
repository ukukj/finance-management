import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { components } from "@/api/schema.gen";
import { signedIn } from "@/test/auth";
import { accountsServe, dashboardResponse, dashboardServes, holdingRow, pendingServes } from "@/test/dashboard";
import {
  apiError,
  created,
  holdingsServe,
  isaAccount,
  ledgerEntriesServe,
  pensionAccount,
  serverError,
} from "@/test/mirae";
import { renderInputPage } from "@/test/renderInputPage";
import { server } from "@/test/server";

type Schemas = components["schemas"];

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

function pendingItem(month: string, name: string) {
  return within(screen.getByRole("region", { name: month })).getByRole("listitem", { name });
}

async function findPendingItem(month: string, name: string) {
  return within(await screen.findByRole("region", { name: month })).findByRole("listitem", { name });
}

async function findRecentEntry(name: string) {
  return within(await screen.findByRole("region", { name: "최근 기록" })).findByRole("listitem", { name });
}

function gate() {
  let open: () => void = () => undefined;
  const opened = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { open, opened };
}

function recordedDividend(log: string[], respond: () => Response | Promise<Response>) {
  return async ({ request }: { request: Request }) => {
    const body = (await request.json()) as Schemas["ManualDividendRequest"];
    log.push(`${new URL(request.url).pathname} ${body.symbol} ${body.date} ${String(body.amount)}`);
    return respond();
  };
}

describe("미래에셋 확인 대기 목록", () => {
  it("확인 대기를 달별로 묶고 오래된 달을 위에 둔다", async () => {
    server.use(
      pendingServes(2, [
        { symbol: "X1", month: "2026-12", expectedKrw: 21000 },
        { symbol: "X1", month: "2026-11", expectedKrw: 21000 },
      ]),
      pendingServes(3, [{ symbol: "X2", month: "2026-12", expectedKrw: 8000 }]),
    );

    renderInputPage();

    await screen.findByRole("region", { name: "2026년 11월" });
    expect(screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent)).toEqual([
      "2026년 11월",
      "2026년 12월",
    ]);
    expect(within(screen.getByRole("region", { name: "2026년 11월" })).getAllByRole("listitem")).toHaveLength(1);
    expect(within(screen.getByRole("region", { name: "2026년 12월" })).getAllByRole("listitem")).toHaveLength(2);
  });

  it("지난 입금일이 있으면 그 '일'로 날짜를 채우고 금액은 예상 금액으로 채운다", async () => {
    server.use(
      dashboardServes(
        dashboardResponse({
          holdings: [
            holdingRow({
              accountId: 2,
              accountKind: "ISA",
              symbol: "X1",
              name: "가상배당A",
              lastPaidDate: "2026-11-01",
            }),
          ],
        }),
      ),
      pendingServes(2, [{ symbol: "X1", month: "2026-12", expectedKrw: 21000 }]),
    );

    renderInputPage();

    const item = await findPendingItem("2026년 12월", "ISA 가상배당A");
    expect(within(item).getByLabelText("날짜")).toHaveValue("2026-12-01");
    expect(within(item).getByLabelText("금액")).toHaveValue(21000);
    expect(within(item).getByText("예상 21,000원")).toBeInTheDocument();
  });

  it("발표된 지급일이 지났으면 지난 입금일 대신 그 지급일로 날짜를 채운다", async () => {
    server.use(
      dashboardServes(
        dashboardResponse({
          holdings: [
            holdingRow({
              accountId: 2,
              accountKind: "ISA",
              symbol: "X1",
              name: "가상배당A",
              lastPaidDate: "2026-11-01",
            }),
          ],
        }),
      ),
      pendingServes(2, [{ symbol: "X1", month: "2026-12", expectedKrw: 21000, payDate: "2026-12-02" }]),
    );

    renderInputPage();

    const item = await findPendingItem("2026년 12월", "ISA 가상배당A");
    expect(within(item).getByLabelText("날짜")).toHaveValue("2026-12-02");
  });

  it("입금됨을 누르면 고친 금액과 날짜로 저장하고 저장됨으로 바뀐다", async () => {
    const posted: unknown[] = [];
    server.use(
      pendingServes(2, [{ symbol: "X1", month: "2026-12", expectedKrw: 21000 }]),
      http.post("/api/accounts/2/dividends", async ({ request }) => {
        posted.push(await request.json());
        return created(101);
      }),
    );
    renderInputPage();
    const item = await findPendingItem("2026년 12월", "ISA X1");

    fireEvent.change(within(item).getByLabelText("날짜"), { target: { value: "2026-12-03" } });
    fireEvent.change(within(item).getByLabelText("금액"), { target: { value: "31200" } });
    fireEvent.click(within(item).getByRole("button", { name: "입금됨" }));

    expect(await screen.findByText("✓ 12/03 31,200원 저장됨")).toBeInTheDocument();
    expect(pendingItem("2026년 12월", "ISA X1")).toHaveTextContent("✓ 12/03 31,200원 저장됨");
    expect(posted).toEqual([{ symbol: "X1", date: "2026-12-03", amount: 31200 }]);
  });

  it("저장한 항목은 확인 대기를 다시 불러와 목록에서 빠져도 저장됨으로 남는다", async () => {
    server.use(
      http.get(
        "/api/accounts/2/pending-dividends",
        () => HttpResponse.json([{ symbol: "X1", month: "2026-12", expectedKrw: 21000 }]),
        {
          once: true,
        },
      ),
      pendingServes(2, [{ symbol: "X3", month: "2026-12", expectedKrw: 5000 }]),
      http.post("/api/accounts/2/dividends", () => created(101)),
    );
    renderInputPage();
    const item = await findPendingItem("2026년 12월", "ISA X1");

    fireEvent.click(within(item).getByRole("button", { name: "입금됨" }));

    expect(await findPendingItem("2026년 12월", "ISA X3")).toBeInTheDocument();
    expect(pendingItem("2026년 12월", "ISA X1")).toHaveTextContent("✓ 12/02 21,000원 저장됨");
  });

  it("모두 입금됨은 하나씩 저장하고 실패한 항목만 이유와 함께 남긴다", async () => {
    const log: string[] = [];
    const firstResponse = gate();
    server.use(
      pendingServes(2, [
        { symbol: "X1", month: "2026-11", expectedKrw: 21000 },
        { symbol: "X1", month: "2026-12", expectedKrw: 21000 },
      ]),
      pendingServes(3, [{ symbol: "X2", month: "2026-12", expectedKrw: 8000 }]),
      http.post(
        "/api/accounts/2/dividends",
        recordedDividend(log, async () => {
          await firstResponse.opened;
          return created(101);
        }),
        { once: true },
      ),
      http.post(
        "/api/accounts/2/dividends",
        recordedDividend(log, () =>
          apiError(409, { code: "MANUAL_NOT_ALLOWED", message: "가상 거절 사유입니다.", fields: {} }),
        ),
      ),
      http.post(
        "/api/accounts/3/dividends",
        recordedDividend(log, () => created(103)),
      ),
    );
    renderInputPage();
    await findPendingItem("2026년 12월", "연금저축 X2");

    fireEvent.click(screen.getByRole("button", { name: "모두 입금됨" }));
    await waitFor(() => {
      expect(log).toEqual(["/api/accounts/2/dividends X1 2026-11-30 21000"]);
    });
    firstResponse.open();

    expect(await screen.findByText("✓ 12/02 8,000원 저장됨")).toBeInTheDocument();
    expect(log).toEqual([
      "/api/accounts/2/dividends X1 2026-11-30 21000",
      "/api/accounts/2/dividends X1 2026-12-02 21000",
      "/api/accounts/3/dividends X2 2026-12-02 8000",
    ]);
    expect(pendingItem("2026년 11월", "ISA X1")).toHaveTextContent("✓ 11/30 21,000원 저장됨");
    expect(pendingItem("2026년 12월", "연금저축 X2")).toHaveTextContent("✓ 12/02 8,000원 저장됨");
    const failed = pendingItem("2026년 12월", "ISA X1");
    expect(within(failed).getByText("가상 거절 사유입니다.")).toBeInTheDocument();
    expect(within(failed).getByRole("button", { name: "입금됨" })).toBeInTheDocument();
  });

  it("날짜를 그 항목의 달 밖으로 바꾸면 저장하지 않고 이유를 보인다", async () => {
    const posted: unknown[] = [];
    server.use(
      pendingServes(2, [{ symbol: "X1", month: "2026-12", expectedKrw: 21000 }]),
      http.post("/api/accounts/2/dividends", async ({ request }) => {
        posted.push(await request.json());
        return created(101);
      }),
    );
    renderInputPage();
    const item = await findPendingItem("2026년 12월", "ISA X1");

    fireEvent.change(within(item).getByLabelText("날짜"), { target: { value: "2026-11-30" } });
    fireEvent.click(within(item).getByRole("button", { name: "입금됨" }));
    expect(within(item).getByLabelText("날짜")).toHaveAccessibleDescription("12월 안의 날짜만 넣을 수 있습니다.");
    await waitFor(() => {
      expect(within(item).getByRole("button", { name: "입금됨" })).toBeEnabled();
    });
    fireEvent.change(within(item).getByLabelText("날짜"), { target: { value: "2026-12-03" } });
    fireEvent.click(within(item).getByRole("button", { name: "입금됨" }));

    expect(await screen.findByText("✓ 12/03 21,000원 저장됨")).toBeInTheDocument();
    expect(posted).toEqual([{ symbol: "X1", date: "2026-12-03", amount: 21000 }]);
  });

  it("확인 대기 금액을 고치면 고친 금액의 한글 단위 미리보기를 보인다", async () => {
    server.use(pendingServes(2, [{ symbol: "X1", month: "2026-12", expectedKrw: 21000 }]));
    renderInputPage();
    const item = await findPendingItem("2026년 12월", "ISA X1");

    fireEvent.change(within(item).getByLabelText("금액"), { target: { value: "31200" } });

    expect(within(item).getByText("3만 1,200원")).toBeInTheDocument();
  });

  it("저장이 400 이면 fields 의 문구를 그 입력칸 옆에 보인다", async () => {
    server.use(
      pendingServes(2, [{ symbol: "X1", month: "2026-12", expectedKrw: 21000 }]),
      http.post("/api/accounts/2/dividends", () =>
        apiError(400, {
          code: "INVALID_REQUEST",
          message: "요청 값이 올바르지 않음",
          fields: { amount: "0보다 커야 합니다" },
        }),
      ),
    );
    renderInputPage();
    const item = await findPendingItem("2026년 12월", "ISA X1");

    fireEvent.change(within(item).getByLabelText("금액"), { target: { value: "0" } });
    fireEvent.click(within(item).getByRole("button", { name: "입금됨" }));

    expect(await within(item).findByText("0보다 커야 합니다")).toBeInTheDocument();
    expect(within(item).getByLabelText("금액")).toHaveAccessibleDescription("0보다 커야 합니다");
  });

  it("저장이 서버 오류(5xx)면 응답 본문과 상관없이 일반 오류 문구를 보인다", async () => {
    server.use(
      pendingServes(2, [{ symbol: "X1", month: "2026-12", expectedKrw: 21000 }]),
      http.post("/api/accounts/2/dividends", () =>
        apiError(500, { code: "INTERNAL", message: "가상 내부 오류 문구", fields: { amount: "가상 내부 필드 문구" } }),
      ),
    );
    renderInputPage();
    const item = await findPendingItem("2026년 12월", "ISA X1");

    fireEvent.click(within(item).getByRole("button", { name: "입금됨" }));

    expect(await within(item).findByText("저장하지 못했습니다. 잠시 뒤 다시 시도해 주세요.")).toBeInTheDocument();
    expect(screen.queryByText("가상 내부 오류 문구")).not.toBeInTheDocument();
    expect(screen.queryByText("가상 내부 필드 문구")).not.toBeInTheDocument();
  });

  it("저장한 배당을 최근 기록에서 지우면 그 항목이 다시 입금됨으로 돌아온다", async () => {
    const x1December = { symbol: "X1", month: "2026-12", expectedKrw: 21000 };
    server.use(
      http.get("/api/accounts/2/pending-dividends", () => HttpResponse.json([x1December]), { once: true }),
      http.get("/api/accounts/2/pending-dividends", () => HttpResponse.json([]), { once: true }),
      pendingServes(2, [x1December]),
      http.get("/api/accounts/2/ledger-entries", () => HttpResponse.json([]), { once: true }),
      http.get(
        "/api/accounts/2/ledger-entries",
        () => HttpResponse.json([{ id: 41, type: "DIVIDEND", symbol: "X1", date: "2026-12-02", amount: 21000 }]),
        { once: true },
      ),
      http.post("/api/accounts/2/dividends", () => created(41)),
      http.delete("/api/ledger-entries/41", () => new HttpResponse(null, { status: 204 })),
      holdingsServe(2, [{ symbol: "X1", name: "가상배당A", quantity: 100, currency: "KRW", profile: null }]),
    );
    renderInputPage();
    fireEvent.click(within(await findPendingItem("2026년 12월", "ISA X1")).getByRole("button", { name: "입금됨" }));
    const entry = await findRecentEntry("2026-12-02 ISA 배당 X1 21,000원");

    fireEvent.click(within(entry).getByRole("button", { name: "지우기" }));
    fireEvent.click(
      within(await screen.findByRole("dialog", { name: "이 기록을 지울까요?" })).getByRole("button", {
        name: "지우기",
      }),
    );

    await waitFor(() => {
      expect(within(pendingItem("2026년 12월", "ISA X1")).getByRole("button", { name: "입금됨" })).toBeInTheDocument();
    });
    expect(pendingItem("2026년 12월", "ISA X1")).not.toHaveTextContent("저장됨");
  });

  it("확인 대기를 불러오지 못하면 빈 목록 대신 실패 문구를 보인다", async () => {
    server.use(http.get("/api/accounts/3/pending-dividends", serverError));

    renderInputPage();

    expect(await screen.findByText("미래에셋 확인 대기를 불러오지 못했습니다.")).toBeInTheDocument();
    expect(screen.queryByText("확인할 입금이 없습니다.")).not.toBeInTheDocument();
  });

  it("확인할 입금이 하나도 없으면 없다고 보인다", async () => {
    renderInputPage();

    expect(await screen.findByText("확인할 입금이 없습니다.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "모두 입금됨" })).not.toBeInTheDocument();
  });
});

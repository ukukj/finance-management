import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";

import { signedIn } from "@/test/auth";
import { accountsServe } from "@/test/dashboard";
import { apiError, holdingsServe, isaAccount } from "@/test/mirae";
import { renderAccountsPage } from "@/test/renderAccountsPage";
import { server } from "@/test/server";

beforeEach(() => {
  server.use(signedIn(), accountsServe([isaAccount]));
});

async function openEditor(holdingName: string) {
  const isa = await screen.findByRole("region", { name: "ISA · 가상 ISA" });
  const holding = await within(isa).findByRole("listitem", { name: holdingName });
  fireEvent.click(within(holding).getByRole("button", { name: "고치기" }));
  return screen.findByRole("dialog", { name: "배당 정보" });
}

function recordedPut(log: unknown[], respond: () => Response = () => new HttpResponse(null, { status: 200 })) {
  return http.put("/api/accounts/2/dividend-profiles/X1", async ({ request }) => {
    log.push(await request.json());
    return respond();
  });
}

describe("배당 정보 편집", () => {
  it("배당 정보는 지급 월이 하나도 없으면 저장할 수 없다", async () => {
    server.use(holdingsServe(2, [{ symbol: "X1", name: "가상배당A", quantity: 100, currency: "KRW", profile: null }]));
    renderAccountsPage();
    const editor = await openEditor("가상배당A");

    fireEvent.change(within(editor).getByLabelText("주당 분배금 (원)"), { target: { value: "150" } });
    expect(within(editor).getByRole("button", { name: "저장" })).toBeDisabled();
    fireEvent.click(within(editor).getByRole("button", { name: "4월" }));
    expect(within(editor).getByRole("button", { name: "저장" })).toBeEnabled();
    fireEvent.click(within(editor).getByRole("button", { name: "4월" }));

    expect(within(editor).getByRole("button", { name: "저장" })).toBeDisabled();
  });

  it("주당 분배금과 고른 지급 월로 저장한다", async () => {
    const put: unknown[] = [];
    server.use(
      holdingsServe(2, [{ symbol: "X1", name: "가상배당A", quantity: 100, currency: "KRW", profile: null }]),
      recordedPut(put),
    );
    renderAccountsPage();
    const editor = await openEditor("가상배당A");

    fireEvent.change(within(editor).getByLabelText("주당 분배금 (원)"), { target: { value: "150" } });
    fireEvent.click(within(editor).getByRole("button", { name: "1월" }));
    fireEvent.click(within(editor).getByRole("button", { name: "4월" }));
    fireEvent.click(within(editor).getByRole("button", { name: "7월" }));
    fireEvent.click(within(editor).getByRole("button", { name: "10월" }));
    fireEvent.click(within(editor).getByRole("button", { name: "저장" }));

    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "배당 정보" })).not.toBeInTheDocument();
    });
    expect(put).toEqual([{ perShare: 150, payMonths: [1, 4, 7, 10] }]);
  });

  it("배당 정보를 저장하면 보유 종목을 다시 받아 새 배당 정보를 보인다", async () => {
    server.use(
      http.get(
        "/api/accounts/2/holdings",
        () => HttpResponse.json([{ symbol: "X1", name: "가상배당A", quantity: 100, currency: "KRW", profile: null }]),
        { once: true },
      ),
      holdingsServe(2, [
        {
          symbol: "X1",
          name: "가상배당A",
          quantity: 100,
          currency: "KRW",
          profile: { perShare: 150, currency: "KRW", payMonths: [6, 12], source: "MANUAL" },
        },
      ]),
      recordedPut([]),
    );
    renderAccountsPage();
    const editor = await openEditor("가상배당A");

    fireEvent.change(within(editor).getByLabelText("주당 분배금 (원)"), { target: { value: "150" } });
    fireEvent.click(within(editor).getByRole("button", { name: "6월" }));
    fireEvent.click(within(editor).getByRole("button", { name: "12월" }));
    fireEvent.click(within(editor).getByRole("button", { name: "저장" }));

    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "배당 정보" })).not.toBeInTheDocument();
    });
    const holding = within(screen.getByRole("region", { name: "ISA · 가상 ISA" })).getByRole("listitem", {
      name: "가상배당A",
    });
    expect(await within(holding).findByText("주당 분배금 150원 · 지급 월 6·12월")).toBeInTheDocument();
    expect(within(holding).queryByText("배당 정보 필요")).not.toBeInTheDocument();
  });

  it("이미 있는 배당 정보는 채워진 채로 열리고 뺀 지급 월은 빼고 저장한다", async () => {
    const put: unknown[] = [];
    server.use(
      holdingsServe(2, [
        {
          symbol: "X1",
          name: "가상배당A",
          quantity: 100,
          currency: "KRW",
          profile: { perShare: 1250, currency: "KRW", payMonths: [1, 4, 7, 10], source: "MANUAL" },
        },
      ]),
      recordedPut(put),
    );
    renderAccountsPage();
    const editor = await openEditor("가상배당A");

    fireEvent.click(within(editor).getByRole("button", { name: "10월" }));
    fireEvent.click(within(editor).getByRole("button", { name: "저장" }));

    await waitFor(() => {
      expect(put).toEqual([{ perShare: 1250, payMonths: [1, 4, 7] }]);
    });
  });

  it("서버가 400 을 주면 fields 를 지급 월 옆에 보이고 창을 닫지 않는다", async () => {
    const put: unknown[] = [];
    server.use(
      holdingsServe(2, [{ symbol: "X1", name: "가상배당A", quantity: 100, currency: "KRW", profile: null }]),
      recordedPut(put, () =>
        apiError(400, {
          code: "INVALID_REQUEST",
          message: "요청 값이 올바르지 않음",
          fields: { payMonths: "1~12 사이 서로 다른 월 1개 이상" },
        }),
      ),
    );
    renderAccountsPage();
    const editor = await openEditor("가상배당A");

    fireEvent.change(within(editor).getByLabelText("주당 분배금 (원)"), { target: { value: "150" } });
    fireEvent.click(within(editor).getByRole("button", { name: "12월" }));
    fireEvent.click(within(editor).getByRole("button", { name: "저장" }));

    expect(await within(editor).findByText("1~12 사이 서로 다른 월 1개 이상")).toBeInTheDocument();
    expect(within(editor).getByRole("group", { name: "지급 월" })).toHaveAccessibleDescription(
      "1~12 사이 서로 다른 월 1개 이상",
    );
    expect(screen.getByRole("dialog", { name: "배당 정보" })).toBeInTheDocument();
    expect(put).toEqual([{ perShare: 150, payMonths: [12] }]);
  });

  it("미래에셋 종목 배당 정보 편집에는 토스 안내 문구가 없다", async () => {
    server.use(holdingsServe(2, [{ symbol: "X1", name: "가상배당A", quantity: 100, currency: "KRW", profile: null }]));
    renderAccountsPage();

    const editor = await openEditor("가상배당A");

    expect(
      within(editor).queryByText("직접 넣은 값은 이 종목의 다음 배당이 들어오면 자동 추정으로 돌아갑니다."),
    ).not.toBeInTheDocument();
  });
});

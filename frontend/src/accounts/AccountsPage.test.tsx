import { onlineManager } from "@tanstack/react-query";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, onTestFinished } from "vitest";

import type { components } from "@/api/schema.gen";
import { signedIn } from "@/test/auth";
import { accountsServe } from "@/test/dashboard";
import { apiError, holdingsServe, isaAccount, pensionAccount, serverError, tossAccount } from "@/test/mirae";
import { renderAccountsPage } from "@/test/renderAccountsPage";
import { server } from "@/test/server";

type Schemas = components["schemas"];

const isaWithDates: Schemas["AccountView"] = {
  ...isaAccount,
  isaType: "GENERAL",
  isaOpenDate: "2024-03-15",
  isaMaturityDate: "2027-03-15",
  priorContributionTotal: 3000000,
};

const miraeHolding: Schemas["HoldingView"] = {
  symbol: "X1",
  name: "가상배당A",
  quantity: 100,
  currency: "KRW",
  profile: null,
};

const tossProfile: Schemas["DividendProfileView"] = {
  perShare: 300,
  currency: "KRW",
  payMonths: [3, 6, 9, 12],
  source: "AUTO",
};

beforeEach(() => {
  server.use(
    signedIn(),
    accountsServe([tossAccount, isaAccount, pensionAccount]),
    holdingsServe(1, []),
    holdingsServe(2, []),
    holdingsServe(3, []),
  );
});

function goOffline() {
  Object.defineProperty(navigator, "onLine", { configurable: true, get: () => false });
  onTestFinished(() => {
    Reflect.deleteProperty(navigator, "onLine");
    onlineManager.setOnline(true);
  });
  fireEvent(window, new Event("offline"));
}

async function choose(scope: HTMLElement, combobox: string, option: string) {
  fireEvent.click(within(scope).getByRole("combobox", { name: combobox }));
  const item = await screen.findByRole("option", { name: option });
  fireEvent.pointerDown(item);
  fireEvent.click(item);
}

async function openAddAccount() {
  fireEvent.click(await screen.findByRole("button", { name: "계좌 추가" }));
  return screen.findByRole("dialog", { name: "계좌 추가" });
}

async function findInfoForm(account: string) {
  return within(await screen.findByRole("region", { name: account })).getByRole("region", { name: "계좌 정보" });
}

async function findHolding(account: string, holding: string) {
  return within(await screen.findByRole("region", { name: account })).findByRole("listitem", { name: holding });
}

describe("계좌 추가", () => {
  it("ISA 계좌 추가는 유형·가입일·만기일이 없으면 저장 버튼이 막힌다", async () => {
    server.use(accountsServe([]));
    renderAccountsPage();
    const dialog = await openAddAccount();

    await choose(dialog, "종류", "ISA");
    fireEvent.change(within(dialog).getByLabelText("이름"), { target: { value: "가상 새 ISA" } });
    expect(within(dialog).getByRole("button", { name: "저장" })).toBeDisabled();
    await choose(dialog, "ISA 유형", "서민형");
    expect(within(dialog).getByRole("button", { name: "저장" })).toBeDisabled();
    fireEvent.change(within(dialog).getByLabelText("가입일"), { target: { value: "2026-11-02" } });
    expect(within(dialog).getByRole("button", { name: "저장" })).toBeDisabled();
    fireEvent.change(within(dialog).getByLabelText("만기일"), { target: { value: "2029-11-02" } });

    expect(within(dialog).getByRole("button", { name: "저장" })).toBeEnabled();
  });

  it("서버가 400 을 주면 fields 를 해당 칸 옆에 보인다", async () => {
    const posted: unknown[] = [];
    server.use(
      accountsServe([]),
      http.post("/api/accounts", async ({ request }) => {
        posted.push(await request.json());
        return apiError(400, {
          code: "INVALID_REQUEST",
          message: "요청 값이 올바르지 않음",
          fields: { isaMaturityDate: "가입일 뒤여야 함" },
        });
      }),
    );
    renderAccountsPage();
    const dialog = await openAddAccount();

    await choose(dialog, "종류", "ISA");
    fireEvent.change(within(dialog).getByLabelText("이름"), { target: { value: "가상 새 ISA" } });
    await choose(dialog, "ISA 유형", "일반형");
    fireEvent.change(within(dialog).getByLabelText("가입일"), { target: { value: "2026-11-02" } });
    fireEvent.change(within(dialog).getByLabelText("만기일"), { target: { value: "2026-11-01" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "저장" }));

    expect(await within(dialog).findByText("가입일 뒤여야 함")).toBeInTheDocument();
    expect(within(dialog).getByLabelText("만기일")).toHaveAccessibleDescription("가입일 뒤여야 함");
    expect(posted).toEqual([
      {
        kind: "ISA",
        name: "가상 새 ISA",
        isaType: "GENERAL",
        isaOpenDate: "2026-11-02",
        isaMaturityDate: "2026-11-01",
      },
    ]);
  });

  it("연금저축 계좌 추가는 ISA 칸 없이 저장하고 새 계좌를 목록에 보인다", async () => {
    const posted: unknown[] = [];
    server.use(
      http.get("/api/accounts", () => HttpResponse.json([tossAccount]), { once: true }),
      accountsServe([
        tossAccount,
        { id: 4, kind: "PENSION_SAVINGS", broker: "MIRAE", name: "가상 새 연금", priorContributionTotal: 1200000 },
      ]),
      holdingsServe(4, []),
      http.post("/api/accounts", async ({ request }) => {
        posted.push(await request.json());
        return HttpResponse.json<Schemas["AccountCreated"]>({ id: 4 }, { status: 201 });
      }),
    );
    renderAccountsPage();
    await screen.findByRole("region", { name: "토스 · 가상 토스" });
    const dialog = await openAddAccount();

    await choose(dialog, "종류", "연금저축");
    fireEvent.change(within(dialog).getByLabelText("이름"), { target: { value: "가상 새 연금" } });
    fireEvent.change(within(dialog).getByLabelText("앱에 기록하지 않은 이전 납입액"), {
      target: { value: "1200000" },
    });
    fireEvent.change(within(dialog).getByLabelText("올해 지금까지 납입액"), { target: { value: "300000" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "저장" }));

    expect(await screen.findByRole("region", { name: "연금저축 · 가상 새 연금" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog", { name: "계좌 추가" })).not.toBeInTheDocument();
    expect(posted).toEqual([
      { kind: "PENSION_SAVINGS", name: "가상 새 연금", priorContributionTotal: 1200000, contributedThisYear: 300000 },
    ]);
  });

  it("연금저축 계좌 추가에서 고른 세액공제율 구간을 함께 보낸다", async () => {
    const posted: unknown[] = [];
    server.use(
      accountsServe([]),
      http.post("/api/accounts", async ({ request }) => {
        posted.push(await request.json());
        return HttpResponse.json<Schemas["AccountCreated"]>({ id: 4 }, { status: 201 });
      }),
    );
    renderAccountsPage();
    const dialog = await openAddAccount();

    await choose(dialog, "종류", "연금저축");
    fireEvent.change(within(dialog).getByLabelText("이름"), { target: { value: "가상 새 연금" } });
    await choose(dialog, "세액공제율 구간", "총급여 5,500만원 이하");
    fireEvent.click(within(dialog).getByRole("button", { name: "저장" }));

    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "계좌 추가" })).not.toBeInTheDocument();
    });
    expect(posted).toEqual([{ kind: "PENSION_SAVINGS", name: "가상 새 연금", pensionCreditBracket: "LOW_INCOME" }]);
  });

  it("계좌 추가의 두 납입액 칸은 각자 입력한 금액의 한글 단위 미리보기를 보인다", async () => {
    renderAccountsPage();
    await screen.findByRole("region", { name: "토스 · 가상 토스" });
    const dialog = await openAddAccount();

    await choose(dialog, "종류", "연금저축");
    fireEvent.change(within(dialog).getByLabelText("앱에 기록하지 않은 이전 납입액"), {
      target: { value: "1200000" },
    });
    fireEvent.change(within(dialog).getByLabelText("올해 지금까지 납입액"), { target: { value: "300000" } });

    expect(within(dialog).getByText("120만원")).toBeInTheDocument();
    expect(within(dialog).getByText("30만원")).toBeInTheDocument();
  });
});

describe("미래에셋 계좌 정보", () => {
  it("계좌 정보의 이전 납입액을 고치면 고친 금액의 한글 단위 미리보기를 보인다", async () => {
    server.use(accountsServe([{ ...pensionAccount, priorContributionTotal: 2400000 }]));
    renderAccountsPage();
    const info = await findInfoForm("연금저축 · 가상 연금");

    fireEvent.change(within(info).getByLabelText("앱에 기록하지 않은 이전 납입액"), { target: { value: "3500000" } });

    expect(within(info).getByText("350만원")).toBeInTheDocument();
  });

  it("이전 납입액 칸 이름은 '앱에 기록하지 않은 이전 납입액'이다", async () => {
    server.use(accountsServe([{ ...pensionAccount, priorContributionTotal: 2400000 }]));
    renderAccountsPage();

    const info = await findInfoForm("연금저축 · 가상 연금");

    expect(within(info).getByRole("spinbutton", { name: "앱에 기록하지 않은 이전 납입액" })).toHaveValue(2400000);
    const dialog = await openAddAccount();
    expect(within(dialog).getByRole("spinbutton", { name: "앱에 기록하지 않은 이전 납입액" })).toHaveValue(null);
  });

  it("ISA 계좌 정보를 고치면 그 값으로 저장하고 저장했다고 보인다", async () => {
    const patched: unknown[] = [];
    server.use(
      accountsServe([isaWithDates]),
      http.patch("/api/accounts/2", async ({ request }) => {
        patched.push(await request.json());
        return HttpResponse.json(isaWithDates);
      }),
    );
    renderAccountsPage();
    const info = await findInfoForm("ISA · 가상 ISA");

    fireEvent.change(within(info).getByLabelText("이름"), { target: { value: "가상 ISA 새이름" } });
    await choose(info, "ISA 유형", "서민형");
    fireEvent.change(within(info).getByLabelText("앱에 기록하지 않은 이전 납입액"), { target: { value: "3500000" } });
    fireEvent.click(within(info).getByRole("button", { name: "저장" }));

    expect(await within(info).findByText("저장했습니다.")).toBeInTheDocument();
    expect(patched).toEqual([
      {
        name: "가상 ISA 새이름",
        isaType: "LOW_INCOME",
        isaOpenDate: "2024-03-15",
        isaMaturityDate: "2027-03-15",
        priorContributionTotal: 3500000,
      },
    ]);
  });

  it("연금저축 계좌 정보 저장은 ISA 칸을 보내지 않는다", async () => {
    const patched: unknown[] = [];
    server.use(
      accountsServe([pensionAccount]),
      http.patch("/api/accounts/3", async ({ request }) => {
        patched.push(await request.json());
        return HttpResponse.json(pensionAccount);
      }),
    );
    renderAccountsPage();
    const info = await findInfoForm("연금저축 · 가상 연금");

    fireEvent.change(within(info).getByLabelText("앱에 기록하지 않은 이전 납입액"), { target: { value: "500000" } });
    fireEvent.click(within(info).getByRole("button", { name: "저장" }));

    await within(info).findByText("저장했습니다.");
    expect(within(info).queryByRole("combobox", { name: "ISA 유형" })).not.toBeInTheDocument();
    expect(patched).toEqual([{ name: "가상 연금", priorContributionTotal: 500000 }]);
  });

  it("세액공제율 구간 칸은 연금저축 계좌 정보에만 있다", async () => {
    server.use(accountsServe([isaWithDates, pensionAccount]));
    renderAccountsPage();

    const pensionInfo = await findInfoForm("연금저축 · 가상 연금");
    const isaInfo = await findInfoForm("ISA · 가상 ISA");

    expect(within(pensionInfo).getByRole("combobox", { name: "세액공제율 구간" })).toBeInTheDocument();
    expect(within(isaInfo).queryByRole("combobox", { name: "세액공제율 구간" })).not.toBeInTheDocument();
  });

  it("저장된 세액공제율 구간이 칸에 골라져 있다", async () => {
    server.use(accountsServe([{ ...pensionAccount, pensionCreditBracket: "LOW_INCOME" }]));
    renderAccountsPage();

    const info = await findInfoForm("연금저축 · 가상 연금");

    expect(within(info).getByRole("combobox", { name: "세액공제율 구간" })).toHaveTextContent("총급여 5,500만원 이하");
  });

  it("연금저축 계좌 정보에서 세액공제율 구간을 고르면 그 구간으로 저장한다", async () => {
    const patched: unknown[] = [];
    server.use(
      accountsServe([pensionAccount]),
      http.patch("/api/accounts/3", async ({ request }) => {
        patched.push(await request.json());
        return HttpResponse.json<Schemas["AccountView"]>({ ...pensionAccount, pensionCreditBracket: "HIGH_INCOME" });
      }),
    );
    renderAccountsPage();
    const info = await findInfoForm("연금저축 · 가상 연금");

    await choose(info, "세액공제율 구간", "총급여 5,500만원 초과");
    fireEvent.click(within(info).getByRole("button", { name: "저장" }));

    await within(info).findByText("저장했습니다.");
    expect(patched).toEqual([{ name: "가상 연금", priorContributionTotal: 0, pensionCreditBracket: "HIGH_INCOME" }]);
  });
});

describe("미래에셋 보유 종목", () => {
  it("미래에셋 보유 수량을 고치면 그 값으로 저장한다", async () => {
    const put: unknown[] = [];
    server.use(
      holdingsServe(2, [miraeHolding]),
      http.put("/api/accounts/2/holdings/X1", async ({ request }) => {
        put.push(await request.json());
        return new HttpResponse(null, { status: 200 });
      }),
    );
    renderAccountsPage();
    const holding = await findHolding("ISA · 가상 ISA", "가상배당A");

    fireEvent.change(within(holding).getByLabelText("수량"), { target: { value: "250" } });
    fireEvent.click(within(holding).getByRole("button", { name: "저장" }));

    expect(await within(holding).findByText("저장했습니다.")).toBeInTheDocument();
    expect(put).toEqual([{ name: "가상배당A", quantity: 250 }]);
  });

  it("미래에셋 보유 수량을 고치면 고친 수량의 주 단위 미리보기를 보인다", async () => {
    server.use(holdingsServe(2, [miraeHolding]));
    renderAccountsPage();
    const holding = await findHolding("ISA · 가상 ISA", "가상배당A");

    fireEvent.change(within(holding).getByLabelText("수량"), { target: { value: "12345" } });

    expect(within(holding).getByText("1만 2,345주")).toBeInTheDocument();
  });

  it("보유 수량 저장이 서버 오류로 실패하면 일반 실패 문구를 보이고 고친 값을 남긴다", async () => {
    server.use(holdingsServe(2, [miraeHolding]), http.put("/api/accounts/2/holdings/X1", serverError));
    renderAccountsPage();
    const holding = await findHolding("ISA · 가상 ISA", "가상배당A");

    fireEvent.change(within(holding).getByLabelText("수량"), { target: { value: "250" } });
    fireEvent.click(within(holding).getByRole("button", { name: "저장" }));

    expect(await within(holding).findByRole("alert")).toHaveTextContent(
      "저장하지 못했습니다. 잠시 뒤 다시 시도해 주세요.",
    );
    expect(within(holding).getByLabelText("수량")).toHaveValue(250);
  });

  it("종목 삭제는 확인 뒤에만 보낸다", async () => {
    const deleted: string[] = [];
    server.use(
      holdingsServe(2, [miraeHolding]),
      http.delete("/api/accounts/2/holdings/:symbol", ({ request }) => {
        deleted.push(new URL(request.url).pathname);
        return new HttpResponse(null, { status: 204 });
      }),
    );
    renderAccountsPage();
    const holding = await findHolding("ISA · 가상 ISA", "가상배당A");

    fireEvent.click(within(holding).getByRole("button", { name: "지우기" }));
    fireEvent.click(
      within(await screen.findByRole("dialog", { name: "이 종목을 지울까요?" })).getByRole("button", { name: "취소" }),
    );
    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "이 종목을 지울까요?" })).not.toBeInTheDocument();
    });
    expect(deleted).toEqual([]);
    fireEvent.click(within(holding).getByRole("button", { name: "지우기" }));
    fireEvent.click(
      within(await screen.findByRole("dialog", { name: "이 종목을 지울까요?" })).getByRole("button", {
        name: "지우기",
      }),
    );

    await waitFor(() => {
      expect(deleted).toEqual(["/api/accounts/2/holdings/X1"]);
    });
  });

  it("종목 추가는 종목코드·이름·수량으로 저장한다", async () => {
    const put: string[] = [];
    server.use(
      http.put("/api/accounts/2/holdings/:symbol", async ({ request }) => {
        put.push(`${new URL(request.url).pathname} ${JSON.stringify(await request.json())}`);
        return new HttpResponse(null, { status: 200 });
      }),
    );
    renderAccountsPage();
    const isa = await screen.findByRole("region", { name: "ISA · 가상 ISA" });
    await within(isa).findByText("보유 종목이 없습니다.");

    fireEvent.click(within(isa).getByRole("button", { name: "종목 추가" }));
    const dialog = await screen.findByRole("dialog", { name: "종목 추가" });
    fireEvent.change(within(dialog).getByLabelText("종목코드"), { target: { value: "X9" } });
    fireEvent.change(within(dialog).getByLabelText("이름"), { target: { value: "가상배당C" } });
    fireEvent.change(within(dialog).getByLabelText("수량"), { target: { value: "30" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "저장" }));

    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "종목 추가" })).not.toBeInTheDocument();
    });
    expect(put).toEqual(['/api/accounts/2/holdings/X9 {"name":"가상배당C","quantity":30}']);
  });

  it("종목 추가 수량을 입력하면 원이 아니라 주 단위 미리보기를 보인다", async () => {
    renderAccountsPage();
    const isa = await screen.findByRole("region", { name: "ISA · 가상 ISA" });
    await within(isa).findByText("보유 종목이 없습니다.");

    fireEvent.click(within(isa).getByRole("button", { name: "종목 추가" }));
    const dialog = await screen.findByRole("dialog", { name: "종목 추가" });
    fireEvent.change(within(dialog).getByLabelText("수량"), { target: { value: "12345" } });

    expect(within(dialog).getByText("1만 2,345주")).toBeInTheDocument();
  });

  it("이미 보유한 종목코드로는 종목을 추가할 수 없다", async () => {
    server.use(holdingsServe(2, [miraeHolding]));
    renderAccountsPage();
    await findHolding("ISA · 가상 ISA", "가상배당A");

    fireEvent.click(
      within(screen.getByRole("region", { name: "ISA · 가상 ISA" })).getByRole("button", { name: "종목 추가" }),
    );
    const dialog = await screen.findByRole("dialog", { name: "종목 추가" });
    fireEvent.change(within(dialog).getByLabelText("종목코드"), { target: { value: "X1" } });
    fireEvent.change(within(dialog).getByLabelText("이름"), { target: { value: "가상배당A" } });
    fireEvent.change(within(dialog).getByLabelText("수량"), { target: { value: "30" } });

    expect(within(dialog).getByLabelText("종목코드")).toHaveAccessibleDescription(
      "이미 있는 종목입니다. 목록에서 수량을 고쳐 주세요.",
    );
    expect(within(dialog).getByRole("button", { name: "저장" })).toBeDisabled();
  });

  it("보유 종목을 불러오지 못하면 불러오는 중 대신 실패 문구를 보인다", async () => {
    server.use(http.get("/api/accounts/2/holdings", serverError));

    renderAccountsPage();

    const isa = await screen.findByRole("region", { name: "ISA · 가상 ISA" });
    expect(await within(isa).findByText("보유 종목을 불러오지 못했습니다.")).toBeInTheDocument();
    expect(within(isa).queryByText("불러오는 중")).not.toBeInTheDocument();
  });
});

describe("토스 보유 종목", () => {
  it("토스 종목은 수량을 고칠 수 없고 배당 정보 편집에 토스 안내 문구가 보인다", async () => {
    server.use(
      holdingsServe(1, [
        { symbol: "T1", name: "가상 토스 종목", quantity: 120, currency: "KRW", profile: tossProfile },
      ]),
    );
    renderAccountsPage();
    const holding = await findHolding("토스 · 가상 토스", "가상 토스 종목");

    expect(within(holding).getByText("수량 120")).toBeInTheDocument();
    expect(within(holding).queryByRole("spinbutton", { name: "수량" })).not.toBeInTheDocument();
    expect(within(holding).queryByRole("button", { name: "지우기" })).not.toBeInTheDocument();
    fireEvent.click(within(holding).getByRole("button", { name: "고치기" }));
    const editor = await screen.findByRole("dialog", { name: "배당 정보" });
    expect(
      within(editor).getByText("직접 넣은 값은 이 종목의 다음 배당이 들어오면 자동 추정으로 돌아갑니다."),
    ).toBeInTheDocument();
  });

  it("배당 정보가 필요한 토스 종목이 목록 위쪽에 먼저 나온다", async () => {
    server.use(
      holdingsServe(1, [
        { symbol: "T1", name: "가상 정보 있는 종목A", quantity: 10, currency: "KRW", profile: tossProfile },
        { symbol: "T2", name: "가상 정보 없는 종목", quantity: 20, currency: "USD", profile: null },
        { symbol: "T3", name: "가상 정보 있는 종목B", quantity: 30, currency: "KRW", profile: tossProfile },
      ]),
    );
    renderAccountsPage();
    const toss = await screen.findByRole("region", { name: "토스 · 가상 토스" });
    await within(toss).findByRole("listitem", { name: "가상 정보 없는 종목" });

    const rows = within(toss).getAllByRole("listitem");
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveAccessibleName("가상 정보 없는 종목");
    expect(rows[1]).toHaveAccessibleName("가상 정보 있는 종목A");
    expect(rows[2]).toHaveAccessibleName("가상 정보 있는 종목B");
    expect(within(toss).getByRole("listitem", { name: "가상 정보 없는 종목" })).toHaveTextContent("배당 정보 필요");
  });
});

describe("계좌 관리로 바로 열기", () => {
  it("account·symbol 쿼리로 열면 그 종목 배당 정보 편집이 열려 있다", async () => {
    server.use(
      holdingsServe(1, [
        { symbol: "T1", name: "가상 토스 종목", quantity: 120, currency: "KRW", profile: tossProfile },
        { symbol: "T2", name: "가상 다른 종목", quantity: 20, currency: "KRW", profile: null },
      ]),
    );

    renderAccountsPage("/accounts?account=1&symbol=T1");

    const editor = await screen.findByRole("dialog", { name: "배당 정보" });
    expect(editor).toHaveAccessibleDescription("가상 토스 종목 (T1)");
    expect(within(editor).getByLabelText("주당 분배금 (원)")).toHaveValue(300);
    expect(within(editor).getByRole("button", { name: "3월" })).toBePressed();
  });

  it("다른 계좌를 가리키는 account·symbol 쿼리는 무시하고 편집을 열지 않는다", async () => {
    server.use(
      holdingsServe(1, [
        { symbol: "T1", name: "가상 토스 종목", quantity: 120, currency: "KRW", profile: tossProfile },
      ]),
    );

    renderAccountsPage("/accounts?account=9&symbol=T1");

    await findHolding("토스 · 가상 토스", "가상 토스 종목");
    expect(screen.queryByRole("dialog", { name: "배당 정보" })).not.toBeInTheDocument();
  });
});

describe("오프라인", () => {
  it("오프라인이면 받은 계좌와 보유 종목을 보이고 '오프라인'과 함께 쓰기 버튼을 모두 막는다", async () => {
    server.use(accountsServe([isaWithDates]), holdingsServe(2, [miraeHolding]));
    renderAccountsPage();
    const holding = await findHolding("ISA · 가상 ISA", "가상배당A");
    const isa = screen.getByRole("region", { name: "ISA · 가상 ISA" });

    goOffline();

    expect(screen.getByText("오프라인")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "계좌 추가" })).toBeDisabled();
    expect(
      within(within(isa).getByRole("region", { name: "계좌 정보" })).getByRole("button", { name: "저장" }),
    ).toBeDisabled();
    expect(within(holding).getByRole("button", { name: "저장" })).toBeDisabled();
    expect(within(holding).getByRole("button", { name: "지우기" })).toBeDisabled();
    expect(within(holding).getByRole("button", { name: "고치기" })).toBeDisabled();
    expect(within(isa).getByRole("button", { name: "종목 추가" })).toBeDisabled();
  });
});

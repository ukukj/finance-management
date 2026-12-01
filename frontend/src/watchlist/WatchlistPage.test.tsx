import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";

import { signedIn } from "@/test/auth";
import { apiError } from "@/test/mirae";
import { renderWatchlistPage } from "@/test/renderWatchlistPage";
import { server } from "@/test/server";
import { kodex200, principlesServe, watchlistServe } from "@/test/watchlist";

beforeEach(() => {
  server.use(signedIn(), principlesServe(""), watchlistServe([]));
});

async function findPrinciples() {
  return screen.findByRole("region", { name: "투자원칙" });
}

describe("투자원칙", () => {
  it("저장한 원칙을 줄바꿈 그대로 보인다", async () => {
    server.use(principlesServe("1. 절세 체감\n2. 분산"));

    renderWatchlistPage();

    const principles = await findPrinciples();
    expect((await within(principles).findByText("1. 절세 체감 2. 분산")).textContent).toBe("1. 절세 체감\n2. 분산");
  });

  it("저장한 원칙이 없으면 '저장한 원칙이 없습니다'를 보인다", async () => {
    renderWatchlistPage();

    const principles = await findPrinciples();
    expect(await within(principles).findByText("저장한 원칙이 없습니다.")).toBeInTheDocument();
  });

  it("편집해 저장하면 PUT 으로 본문을 보내고 저장된 본문을 보인다", async () => {
    let saved = "1. 절세 체감";
    const put: unknown[] = [];
    server.use(
      http.get("/api/principles", () => HttpResponse.json({ content: saved, updatedAt: "2026-12-01T09:00:00+09:00" })),
      http.put("/api/principles", async ({ request }) => {
        const body = (await request.json()) as { content: string };
        put.push(body);
        saved = body.content;
        return HttpResponse.json({ content: saved, updatedAt: "2026-12-02T10:00:00+09:00" });
      }),
    );
    renderWatchlistPage();
    const principles = await findPrinciples();
    fireEvent.click(await within(principles).findByRole("button", { name: "편집" }));

    fireEvent.change(within(principles).getByLabelText("원칙 본문"), { target: { value: "1. 절세 체감\n2. 분산" } });
    fireEvent.click(within(principles).getByRole("button", { name: "저장" }));

    await waitFor(() => {
      expect(within(principles).queryByLabelText("원칙 본문")).not.toBeInTheDocument();
    });
    expect((await within(principles).findByText("1. 절세 체감 2. 분산")).textContent).toBe("1. 절세 체감\n2. 분산");
    expect(put).toEqual([{ content: "1. 절세 체감\n2. 분산" }]);
  });

  it("저장하지 못하면 편집 칸을 남기고 알린다", async () => {
    server.use(
      principlesServe("1. 절세 체감"),
      http.put("/api/principles", () => HttpResponse.error()),
    );
    renderWatchlistPage();
    const principles = await findPrinciples();
    fireEvent.click(await within(principles).findByRole("button", { name: "편집" }));

    fireEvent.click(within(principles).getByRole("button", { name: "저장" }));

    expect(await within(principles).findByRole("alert")).toHaveTextContent(
      "저장하지 못했습니다. 잠시 뒤 다시 시도해 주세요.",
    );
    expect(within(principles).getByLabelText("원칙 본문")).toHaveValue("1. 절세 체감");
  });
});

describe("관심종목", () => {
  it("관심종목마다 보유 종목과의 상관계수와 주 수를 보이고, 표본이 모자라거나 계산할 수 없으면 그렇게 보인다", async () => {
    server.use(watchlistServe([kodex200]));

    renderWatchlistPage();

    const card = await screen.findByRole("listitem", { name: "KODEX 200" });
    expect(within(card).getByText("069500 · 시세 2026-12-01까지")).toBeInTheDocument();
    expect(within(card).getByRole("row", { name: "TIGER 리츠부동산인프라 -0.12 · 156주" })).toBeInTheDocument();
    expect(
      within(card).getByRole("row", { name: "TIGER 미국나스닥100타겟데일리커버드콜 0.40 · 127주" }),
    ).toBeInTheDocument();
    expect(within(card).getByRole("row", { name: "KODEX 200커버드콜액티브 표본 부족 · 20주" })).toBeInTheDocument();
    expect(within(card).getByRole("row", { name: "케이뱅크 표본 부족 · 0주" })).toBeInTheDocument();
    expect(within(card).getByRole("row", { name: "솔루스첨단소재 계산 불가 · 40주" })).toBeInTheDocument();
  });

  it("보유 종목이 없으면 비교할 보유 종목이 없다고 보인다", async () => {
    server.use(watchlistServe([{ ...kodex200, correlations: [] }]));

    renderWatchlistPage();

    const card = await screen.findByRole("listitem", { name: "KODEX 200" });
    expect(within(card).getByText("비교할 보유 종목이 없습니다.")).toBeInTheDocument();
  });

  it("추가한 관심종목이 없으면 그렇게 보인다", async () => {
    renderWatchlistPage();

    expect(await screen.findByText("추가한 관심종목이 없습니다.")).toBeInTheDocument();
  });

  it("종목 코드를 추가하면 앞뒤 공백을 뺀 코드를 POST 로 보내고 입력 칸을 비운다", async () => {
    const posted: unknown[] = [];
    server.use(
      http.post("/api/watchlist", async ({ request }) => {
        posted.push(await request.json());
        return HttpResponse.json({ id: 7 }, { status: 201 });
      }),
    );
    renderWatchlistPage();
    const input = await screen.findByLabelText("종목 코드");

    fireEvent.change(input, { target: { value: " 069500 " } });
    fireEvent.click(screen.getByRole("button", { name: "추가" }));

    await waitFor(() => {
      expect(input).toHaveValue("");
    });
    expect(posted).toEqual([{ symbol: "069500" }]);
  });

  it("토스가 모르는 코드면 종목 코드 칸에 그 사유를 보인다", async () => {
    server.use(
      http.post("/api/watchlist", () =>
        apiError(400, {
          code: "INVALID_REQUEST",
          message: "요청 값이 올바르지 않음",
          fields: { symbol: "종목을 찾지 못함" },
        }),
      ),
    );
    renderWatchlistPage();
    const input = await screen.findByLabelText("종목 코드");

    fireEvent.change(input, { target: { value: "999999" } });
    fireEvent.click(screen.getByRole("button", { name: "추가" }));

    expect(await screen.findByText("종목을 찾지 못함")).toBeInTheDocument();
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveValue("999999");
  });

  it("토스 조회가 실패하면 추가하지 못했다고 알린다", async () => {
    server.use(
      http.post("/api/watchlist", () =>
        apiError(502, { code: "UPSTREAM_UNAVAILABLE", message: "토스 조회 실패", fields: {} }),
      ),
    );
    renderWatchlistPage();

    fireEvent.change(await screen.findByLabelText("종목 코드"), { target: { value: "069500" } });
    fireEvent.click(screen.getByRole("button", { name: "추가" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("추가하지 못했습니다. 잠시 뒤 다시 시도해 주세요.");
  });

  it("삭제하면 그 관심종목을 DELETE 하고 목록에서 뺀다", async () => {
    let items = [kodex200];
    const deleted: string[] = [];
    server.use(
      http.get("/api/watchlist", () => HttpResponse.json(items)),
      http.delete("/api/watchlist/:id", ({ params }) => {
        deleted.push(String(params.id));
        items = [];
        return new HttpResponse(null, { status: 204 });
      }),
    );
    renderWatchlistPage();

    fireEvent.click(await screen.findByRole("button", { name: "KODEX 200 삭제" }));

    expect(await screen.findByText("추가한 관심종목이 없습니다.")).toBeInTheDocument();
    expect(deleted).toEqual(["7"]);
  });
});

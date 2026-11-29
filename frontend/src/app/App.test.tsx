import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createApi } from "@/api/client";
import { type AuthSession, createAuthSession } from "@/auth/session";
import { accessTokenIssued, refreshRejected, unauthorized } from "@/test/auth";
import { accountsServe, dashboardResponse, dashboardServes, noTaxAccounts, taxCardsServe } from "@/test/dashboard";
import { server } from "@/test/server";

import { App } from "./App";
import { routes } from "./routes";

beforeEach(() => {
  server.use(taxCardsServe(noTaxAccounts), accountsServe([]));
});

function renderApp(session: AuthSession, path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App session={session} />
    </MemoryRouter>,
  );
}

describe("앱 시작과 로그인 유지", () => {
  it("앱을 열 때 refresh 쿠키가 유효하면 로그인 화면 없이 첫 화면이 열린다", async () => {
    server.use(
      http.post("/api/auth/refresh", () => accessTokenIssued("t1")),
      dashboardServes(dashboardResponse()),
    );

    renderApp(createAuthSession(), routes.dashboard);

    expect(await screen.findByRole("heading", { name: "배당" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "로그인" })).not.toBeInTheDocument();
  });

  it("앱을 열 때 refresh 쿠키가 유효하지 않으면 로그인 화면이 열린다", async () => {
    server.use(http.post("/api/auth/refresh", () => refreshRejected()));

    renderApp(createAuthSession(), routes.dashboard);

    expect(await screen.findByRole("button", { name: "로그인" })).toBeInTheDocument();
  });

  it("앱을 열 때 네트워크가 없으면 로그인 화면 대신 앱을 연다", async () => {
    server.use(
      http.post("/api/auth/refresh", () => HttpResponse.error()),
      http.get("/api/dashboard", () => HttpResponse.error()),
    );

    renderApp(createAuthSession(), routes.dashboard);

    expect(await screen.findByRole("heading", { name: "배당" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "로그인" })).not.toBeInTheDocument();
  });

  it("오프라인으로 열었다가 다시 온라인이 되면 재발급을 시도하고, 실패하면 로그인 화면으로 간다", async () => {
    const refreshAfterOnline = vi.fn(() => refreshRejected());
    server.use(
      http.post("/api/auth/refresh", () => HttpResponse.error(), { once: true }),
      http.post("/api/auth/refresh", refreshAfterOnline),
      http.get("/api/dashboard", () => HttpResponse.error()),
    );
    renderApp(createAuthSession(), routes.dashboard);
    await screen.findByRole("heading", { name: "배당" });

    fireEvent(window, new Event("online"));

    expect(await screen.findByRole("button", { name: "로그인" })).toBeInTheDocument();
    expect(refreshAfterOnline).toHaveBeenCalledTimes(1);
  });

  it("앱을 열 때 재발급이 서버 오류(5xx)였어도 online 이벤트가 오면 다시 재발급해 로그인 상태가 된다", async () => {
    server.use(
      http.post("/api/auth/refresh", () => new HttpResponse(null, { status: 502 }), { once: true }),
      http.post("/api/auth/refresh", () => accessTokenIssued("t1")),
      http.get("/api/dashboard", () => new HttpResponse(null, { status: 502 })),
    );
    const session = createAuthSession();
    renderApp(session, routes.dashboard);
    await screen.findByRole("heading", { name: "배당" });

    fireEvent(window, new Event("online"));

    await waitFor(() => {
      expect(session.status).toBe("signed-in");
    });
    expect(session.accessToken).toBe("t1");
  });

  it("오프라인으로 연 뒤 online 이벤트 없이 API 재발급이 실패해도 로그인 화면으로 간다", async () => {
    server.use(
      http.post("/api/auth/refresh", () => HttpResponse.error(), { once: true }),
      http.post("/api/auth/refresh", () => refreshRejected()),
      http.get("/api/dashboard", unauthorized),
    );
    const session = createAuthSession();
    renderApp(session, routes.dashboard);
    await screen.findByRole("heading", { name: "배당" });

    await act(async () => {
      await createApi(session).GET("/api/dashboard");
    });

    expect(await screen.findByRole("button", { name: "로그인" })).toBeInTheDocument();
  });

  it("재발급도 실패하면 토큰을 지우고 로그인 화면으로 간다", async () => {
    server.use(
      http.post("/api/auth/refresh", () => accessTokenIssued("t1"), { once: true }),
      http.post("/api/auth/refresh", () => refreshRejected()),
      http.get("/api/dashboard", unauthorized),
    );
    const session = createAuthSession();
    renderApp(session, routes.dashboard);
    await screen.findByRole("heading", { name: "배당" });

    await act(async () => {
      await createApi(session).GET("/api/dashboard");
    });

    expect(session.accessToken).toBeNull();
    expect(await screen.findByRole("button", { name: "로그인" })).toBeInTheDocument();
  });

  it("로그인 화면에서 로그인에 성공하면 첫 화면으로 간다", async () => {
    server.use(
      http.post("/api/auth/refresh", () => refreshRejected()),
      http.post("/api/auth/login", () => accessTokenIssued("t1")),
      dashboardServes(dashboardResponse()),
    );
    renderApp(createAuthSession(), routes.login);

    fireEvent.change(await screen.findByLabelText("아이디"), { target: { value: "owner" } });
    fireEvent.change(screen.getByLabelText("비밀번호"), { target: { value: "pw-1234" } });
    fireEvent.click(screen.getByRole("button", { name: "로그인" }));

    expect(await screen.findByRole("heading", { name: "배당" })).toBeInTheDocument();
  });
});

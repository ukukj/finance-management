import { fireEvent, render, screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";

import type { components } from "@/api/schema.gen";
import { routes } from "@/app/routes";
import { server } from "@/test/server";

import { LoginPage } from "./LoginPage";
import { type AuthSession, createAuthSession } from "./session";

type Schemas = components["schemas"];

function renderLoginPage(session: AuthSession = createAuthSession()) {
  render(
    <MemoryRouter initialEntries={[routes.login]}>
      <LoginPage session={session} />
    </MemoryRouter>,
  );
}

function submitLogin(username: string, password: string) {
  fireEvent.change(screen.getByLabelText("아이디"), { target: { value: username } });
  fireEvent.change(screen.getByLabelText("비밀번호"), { target: { value: password } });
  fireEvent.click(screen.getByRole("button", { name: "로그인" }));
}

describe("로그인 화면", () => {
  it("아이디·비밀번호가 틀리면 '아이디 또는 비밀번호가 맞지 않습니다.'를 보여준다", async () => {
    server.use(
      http.post("/api/auth/login", () =>
        HttpResponse.json<Schemas["ApiError"]>(
          { code: "BAD_CREDENTIALS", message: "아이디 또는 비밀번호가 틀림", fields: {} },
          { status: 401 },
        ),
      ),
    );
    renderLoginPage();

    submitLogin("owner", "wrong-pw");

    expect(await screen.findByRole("alert")).toHaveTextContent(/^아이디 또는 비밀번호가 맞지 않습니다\.$/);
  });

  it("로그인이 잠기면 풀리는 시각을 보여준다", async () => {
    server.use(
      http.post("/api/auth/login", () =>
        HttpResponse.json<Schemas["LoginLockedError"]>(
          { code: "LOGIN_LOCKED", message: "로그인 실패가 많아 잠김", lockedUntil: "2026-11-29T10:15:00+09:00" },
          { status: 423 },
        ),
      ),
    );
    renderLoginPage();

    submitLogin("owner", "wrong-pw");

    expect(await screen.findByRole("alert")).toHaveTextContent(/^로그인 시도가 많아 10:15까지 막혔습니다\.$/);
  });

  it("서버 오류면 서버 오류 문구를 보여준다", async () => {
    server.use(
      http.post("/api/auth/login", () =>
        HttpResponse.json(
          { type: "about:blank", title: "Internal Server Error", status: 500, instance: "/api/auth/login" },
          { status: 500, headers: { "Content-Type": "application/problem+json" } },
        ),
      ),
    );
    renderLoginPage();

    submitLogin("owner", "pw-1234");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /^서버 오류로 로그인하지 못했습니다\. 잠시 뒤 다시 시도해 주세요\.$/,
    );
  });

  it("서버에 닿지 못하면 서버 오류 문구를 보여준다", async () => {
    server.use(http.post("/api/auth/login", () => HttpResponse.error()));
    renderLoginPage();

    submitLogin("owner", "pw-1234");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /^서버 오류로 로그인하지 못했습니다\. 잠시 뒤 다시 시도해 주세요\.$/,
    );
  });

  it("로그인 응답 본문을 끝까지 읽지 못하면 서버 오류 문구를 보여준다", async () => {
    server.use(
      http.post(
        "/api/auth/login",
        () => new HttpResponse('{"accessToken":"t1","expi', { headers: { "Content-Type": "application/json" } }),
      ),
    );
    renderLoginPage();

    submitLogin("owner", "pw-1234");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /^서버 오류로 로그인하지 못했습니다\. 잠시 뒤 다시 시도해 주세요\.$/,
    );
  });

  it("잠김 응답의 풀리는 시각을 읽을 수 없으면 서버 오류 문구를 보여준다", async () => {
    server.use(
      http.post("/api/auth/login", () =>
        HttpResponse.json<Schemas["LoginLockedError"]>(
          { code: "LOGIN_LOCKED", message: "로그인 실패가 많아 잠김", lockedUntil: "곧" },
          { status: 423 },
        ),
      ),
    );
    renderLoginPage();

    submitLogin("owner", "wrong-pw");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /^서버 오류로 로그인하지 못했습니다\. 잠시 뒤 다시 시도해 주세요\.$/,
    );
  });

  it("로그인 처리가 예외로 끝나도 서버 오류 문구를 보이고 로그인 버튼을 다시 누를 수 있다", async () => {
    const session: AuthSession = {
      ...createAuthSession(),
      login: () => Promise.reject(new Error("예상하지 못한 오류")),
    };
    renderLoginPage(session);

    submitLogin("owner", "pw-1234");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /^서버 오류로 로그인하지 못했습니다\. 잠시 뒤 다시 시도해 주세요\.$/,
    );
    expect(screen.getByRole("button", { name: "로그인" })).toBeEnabled();
  });
});

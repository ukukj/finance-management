import { http, HttpResponse } from "msw";
import { describe, expect, it, onTestFinished, vi } from "vitest";

import { createApi } from "@/api/client";
import { accessTokenIssued, unauthorized } from "@/test/auth";
import { server } from "@/test/server";

import { createAuthSession } from "./session";

function loginIssues(accessToken: string) {
  return http.post("/api/auth/login", () => accessTokenIssued(accessToken));
}

function signal() {
  let fire: () => void = () => undefined;
  const fired = new Promise<void>((resolve) => {
    fire = () => {
      resolve();
    };
  });
  return { fire, fired };
}

function serverError() {
  return HttpResponse.json(
    { type: "about:blank", title: "Internal Server Error", status: 500 },
    { status: 500, headers: { "Content-Type": "application/problem+json" } },
  );
}

describe("인증 세션", () => {
  it("로그인에 성공하면 이후 API 요청에 Bearer 토큰을 붙인다", async () => {
    const authorizations: (string | null)[] = [];
    server.use(
      loginIssues("t1"),
      http.get("/api/dashboard", ({ request }) => {
        authorizations.push(request.headers.get("Authorization"));
        return HttpResponse.json({});
      }),
    );
    const session = createAuthSession();

    await session.login("owner", "pw-1234");
    await createApi(session).GET("/api/dashboard");

    expect(authorizations).toEqual(["Bearer t1"]);
  });

  it("API 가 401 이면 재발급 한 번 뒤 원래 요청을 다시 보낸다", async () => {
    const authorizations: (string | null)[] = [];
    const refresh = vi.fn(() => accessTokenIssued("t2"));
    server.use(
      loginIssues("t1"),
      http.post("/api/auth/refresh", refresh),
      http.get(
        "/api/dashboard",
        ({ request }) => {
          authorizations.push(request.headers.get("Authorization"));
          return unauthorized();
        },
        { once: true },
      ),
      http.get("/api/dashboard", ({ request }) => {
        authorizations.push(request.headers.get("Authorization"));
        return HttpResponse.json({});
      }),
    );
    const session = createAuthSession();
    await session.login("owner", "pw-1234");

    const { response } = await createApi(session).GET("/api/dashboard");

    expect(response.status).toBe(200);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(authorizations).toEqual(["Bearer t1", "Bearer t2"]);
  });

  it("본문이 있는 요청이 401 이면 재발급 뒤 같은 본문으로 다시 보낸다", async () => {
    const retriedBodies: unknown[] = [];
    server.use(
      loginIssues("t1"),
      http.post("/api/auth/refresh", () => accessTokenIssued("t2")),
      http.post("/api/accounts/:id/deposits", unauthorized, { once: true }),
      http.post("/api/accounts/:id/deposits", async ({ request }) => {
        retriedBodies.push(await request.json());
        return HttpResponse.json({}, { status: 201 });
      }),
    );
    const session = createAuthSession();
    await session.login("owner", "pw-1234");

    const { response } = await createApi(session).POST("/api/accounts/{id}/deposits", {
      params: { path: { id: 7 } },
      body: { amount: 300000, date: "2026-11-27" },
    });

    expect(response.status).toBe(201);
    expect(retriedBodies).toEqual([{ amount: 300000, date: "2026-11-27" }]);
  });

  it("동시에 받은 401 여러 개는 재발급을 한 번만 부른다", async () => {
    const dashboardArrived = signal();
    const taxCardsArrived = signal();
    const bothArrived = Promise.all([dashboardArrived.fired, taxCardsArrived.fired]);
    const refresh = vi.fn(() => accessTokenIssued("t2"));
    server.use(
      loginIssues("t1"),
      http.post("/api/auth/refresh", refresh),
      http.get(
        "/api/dashboard",
        async () => {
          dashboardArrived.fire();
          await bothArrived;
          return unauthorized();
        },
        { once: true },
      ),
      http.get("/api/dashboard", () => HttpResponse.json({})),
      http.get(
        "/api/tax-cards",
        async () => {
          taxCardsArrived.fire();
          await bothArrived;
          return unauthorized();
        },
        { once: true },
      ),
      http.get("/api/tax-cards", () => HttpResponse.json([])),
    );
    const session = createAuthSession();
    await session.login("owner", "pw-1234");
    const api = createApi(session);

    const [dashboard, taxCards] = await Promise.all([api.GET("/api/dashboard"), api.GET("/api/tax-cards")]);

    expect(refresh).toHaveBeenCalledTimes(1);
    expect(dashboard.response.status).toBe(200);
    expect(taxCards.response.status).toBe(200);
  });

  it("Web Locks 를 쓸 수 있으면 'refresh-token' 잠금 안에서 재발급한다", async () => {
    const lockRequest = vi.fn((_name: string, callback: () => Promise<unknown>) => callback());
    Object.defineProperty(navigator, "locks", { configurable: true, value: { request: lockRequest } });
    onTestFinished(() => {
      Reflect.deleteProperty(navigator, "locks");
    });
    server.use(
      loginIssues("t1"),
      http.post("/api/auth/refresh", () => accessTokenIssued("t2")),
      http.get("/api/dashboard", unauthorized, { once: true }),
      http.get("/api/dashboard", () => HttpResponse.json({})),
    );
    const session = createAuthSession();
    await session.login("owner", "pw-1234");

    const { response } = await createApi(session).GET("/api/dashboard");

    expect(lockRequest).toHaveBeenCalledWith("refresh-token", expect.any(Function));
    expect(response.status).toBe(200);
    expect(session.accessToken).toBe("t2");
  });

  it("로그아웃하면 서버 로그아웃을 부르고 토큰을 지운다", async () => {
    const logout = vi.fn(() => new HttpResponse(null, { status: 204 }));
    server.use(loginIssues("t1"), http.post("/api/auth/logout", logout));
    const session = createAuthSession();
    await session.login("owner", "pw-1234");

    await session.logout();

    expect(logout).toHaveBeenCalledTimes(1);
    expect(session.accessToken).toBeNull();
  });

  it("로그아웃하면 onLogout 리스너를 부른다", async () => {
    const onLogout = vi.fn();
    server.use(
      loginIssues("t1"),
      http.post("/api/auth/logout", () => new HttpResponse(null, { status: 204 })),
    );
    const session = createAuthSession();
    await session.login("owner", "pw-1234");
    session.onLogout(onLogout);

    await session.logout();

    expect(onLogout).toHaveBeenCalledTimes(1);
  });

  it("서버 로그아웃이 실패하면 토큰을 지우지 않고 실패를 알린다", async () => {
    const onLogout = vi.fn();
    server.use(loginIssues("t1"), http.post("/api/auth/logout", serverError));
    const session = createAuthSession();
    await session.login("owner", "pw-1234");
    session.onLogout(onLogout);

    const logout = session.logout();

    await expect(logout).rejects.toThrow("서버 로그아웃 실패 (HTTP 500)");
    expect(session.accessToken).toBe("t1");
    expect(onLogout).not.toHaveBeenCalled();
  });

  it("refresh 쿠키가 유효하면 restore 는 ok 이고 토큰을 받는다", async () => {
    server.use(http.post("/api/auth/refresh", () => accessTokenIssued("t1")));
    const session = createAuthSession();

    const result = await session.restore();

    expect(result).toBe("ok");
    expect(session.accessToken).toBe("t1");
  });

  it("재발급 요청이 네트워크에서 실패하면 restore 는 offline 이다", async () => {
    server.use(http.post("/api/auth/refresh", () => HttpResponse.error()));
    const session = createAuthSession();

    const result = await session.restore();

    expect(result).toBe("offline");
  });

  it("로그인한 뒤 401 의 재발급이 네트워크에서 실패하면 로그인 상태를 유지한다", async () => {
    server.use(
      loginIssues("t1"),
      http.post("/api/auth/refresh", () => HttpResponse.error()),
      http.get("/api/dashboard", unauthorized),
    );
    const session = createAuthSession();
    await session.login("owner", "pw-1234");

    await expect(createApi(session).GET("/api/dashboard")).rejects.toThrow();

    expect(session.status).toBe("signed-in");
    expect(session.accessToken).toBe("t1");
  });

  it("로그인한 뒤 401 의 재발급이 네트워크에서 실패하면 API 호출은 옛 401 대신 네트워크 오류로 실패한다", async () => {
    server.use(
      loginIssues("t1"),
      http.post("/api/auth/refresh", () => HttpResponse.error()),
      http.get("/api/dashboard", unauthorized),
    );
    const session = createAuthSession();
    await session.login("owner", "pw-1234");

    const call = createApi(session).GET("/api/dashboard");

    await expect(call).rejects.toBeInstanceOf(TypeError);
    await expect(call).rejects.toThrow(/^토큰 재발급 실패 \(네트워크\)$/);
  });

  it("재발급 요청이 8초 안에 끝나지 않으면 restore 는 offline 이다", async () => {
    const timeout = vi
      .spyOn(AbortSignal, "timeout")
      .mockImplementation(() => AbortSignal.abort(new DOMException("signal timed out", "TimeoutError")));
    onTestFinished(() => {
      timeout.mockRestore();
    });
    server.use(http.post("/api/auth/refresh", () => new Promise<never>(() => undefined)));
    const session = createAuthSession();

    const result = await session.restore();

    expect(result).toBe("offline");
    expect(session.status).toBe("offline");
    expect(timeout).toHaveBeenCalledWith(8000);
  });

  it("재발급 응답 본문을 끝까지 읽지 못하면 restore 는 offline 이다", async () => {
    server.use(
      http.post(
        "/api/auth/refresh",
        () => new HttpResponse('{"accessToken":"t1","expi', { headers: { "Content-Type": "application/json" } }),
      ),
    );
    const session = createAuthSession();

    const result = await session.restore();

    expect(result).toBe("offline");
    expect(session.accessToken).toBeNull();
  });

  it("재발급이 서버 오류면 restore 는 offline 이다", async () => {
    server.use(http.post("/api/auth/refresh", serverError));
    const session = createAuthSession();

    const result = await session.restore();

    expect(result).toBe("offline");
  });

  it("로그인 중 재발급이 서버 오류(5xx)면 토큰을 지우지 않고 네트워크 오류로 알린다", async () => {
    server.use(
      loginIssues("t1"),
      http.post("/api/auth/refresh", serverError),
      http.get("/api/dashboard", unauthorized),
    );
    const session = createAuthSession();
    await session.login("owner", "pw-1234");

    const call = createApi(session).GET("/api/dashboard");

    await expect(call).rejects.toBeInstanceOf(TypeError);
    await expect(call).rejects.toThrow(/^토큰 재발급 실패 \(네트워크\)$/);
    expect(session.status).toBe("signed-in");
    expect(session.accessToken).toBe("t1");
  });
});

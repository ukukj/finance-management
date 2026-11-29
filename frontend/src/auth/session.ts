import type { components } from "@/api/schema.gen";

type Schemas = components["schemas"];

export type LoginResult =
  { kind: "ok" } | { kind: "bad-credentials" } | { kind: "locked"; lockedUntil: Date } | { kind: "server-error" };

export type AuthStatus = "unknown" | "signed-in" | "offline" | "signed-out";

export type RestoreResult = "ok" | "unauthenticated" | "offline";

export interface AuthSession {
  readonly accessToken: string | null;
  readonly status: AuthStatus;
  restore: () => Promise<RestoreResult>;
  login: (username: string, password: string) => Promise<LoginResult>;
  logout: () => Promise<void>;
  fetch: (request: Request) => Promise<Response>;
  subscribe: (listener: () => void) => () => void;
  onLogout: (listener: () => void) => () => void;
}

const REFRESH_LOCK = "refresh-token";
const REFRESH_TIMEOUT_MS = 8000;

function apiUrl(path: string): URL {
  return new URL(path, location.origin);
}

async function exclusively(task: () => Promise<RestoreResult>): Promise<RestoreResult> {
  if ("locks" in navigator) {
    return navigator.locks.request(REFRESH_LOCK, task);
  }
  return task();
}

export function createAuthSession(baseFetch: typeof fetch = (input, init) => fetch(input, init)): AuthSession {
  let accessToken: string | null = null;
  let status: AuthStatus = "unknown";
  let refreshing: Promise<RestoreResult> | null = null;
  const listeners = new Set<() => void>();
  const logoutListeners = new Set<() => void>();

  function update(nextToken: string | null, nextStatus: AuthStatus) {
    accessToken = nextToken;
    status = nextStatus;
    listeners.forEach((listener) => {
      listener();
    });
  }

  async function readAccessToken(response: Response): Promise<string> {
    const issued = (await response.json()) as Schemas["AccessTokenResponse"];
    return issued.accessToken;
  }

  function refreshUnavailable(): RestoreResult {
    if (status === "unknown") {
      update(null, "offline");
    }
    return "offline";
  }

  async function requestNewAccessToken(): Promise<RestoreResult> {
    let issuedToken: string;
    try {
      const response = await baseFetch(apiUrl("/api/auth/refresh"), {
        method: "POST",
        signal: AbortSignal.timeout(REFRESH_TIMEOUT_MS),
      });
      if (response.status >= 500) {
        return refreshUnavailable();
      }
      if (!response.ok) {
        update(null, "signed-out");
        return "unauthenticated";
      }
      issuedToken = await readAccessToken(response);
    } catch {
      return refreshUnavailable();
    }
    update(issuedToken, "signed-in");
    return "ok";
  }

  function refresh(): Promise<RestoreResult> {
    refreshing ??= exclusively(requestNewAccessToken).finally(() => {
      refreshing = null;
    });
    return refreshing;
  }

  function authorize(request: Request): Request {
    if (accessToken !== null) {
      request.headers.set("Authorization", `Bearer ${accessToken}`);
    }
    return request;
  }

  async function requestLogin(credentials: Schemas["LoginRequest"]): Promise<LoginResult> {
    const response = await baseFetch(apiUrl("/api/auth/login"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(credentials),
    });
    if (response.ok) {
      update(await readAccessToken(response), "signed-in");
      return { kind: "ok" };
    }
    if (response.status === 401) {
      return { kind: "bad-credentials" };
    }
    if (response.status === 423) {
      const locked = (await response.json()) as Schemas["LoginLockedError"];
      const lockedUntil = new Date(locked.lockedUntil);
      return Number.isNaN(lockedUntil.getTime()) ? { kind: "server-error" } : { kind: "locked", lockedUntil };
    }
    return { kind: "server-error" };
  }

  async function login(username: string, password: string): Promise<LoginResult> {
    try {
      return await requestLogin({ username, password });
    } catch {
      return { kind: "server-error" };
    }
  }

  return {
    get accessToken() {
      return accessToken;
    },

    get status() {
      return status;
    },

    restore: refresh,

    login,

    logout: async () => {
      const response = await baseFetch(apiUrl("/api/auth/logout"), { method: "POST" });
      if (response.status !== 204) {
        throw new Error(`서버 로그아웃 실패 (HTTP ${String(response.status)})`);
      }
      update(null, "signed-out");
      logoutListeners.forEach((listener) => {
        listener();
      });
    },

    fetch: async (request) => {
      const retry = request.clone();
      const response = await baseFetch(authorize(request));
      if (response.status !== 401) {
        return response;
      }
      const refreshed = await refresh();
      if (refreshed === "offline") {
        throw new TypeError("토큰 재발급 실패 (네트워크)");
      }
      return refreshed === "ok" ? baseFetch(authorize(retry)) : response;
    },

    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    onLogout: (listener) => {
      logoutListeners.add(listener);
      return () => {
        logoutListeners.delete(listener);
      };
    },
  };
}

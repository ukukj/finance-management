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

  async function signIn(response: Response) {
    const issued = (await response.json()) as Schemas["AccessTokenResponse"];
    update(issued.accessToken, "signed-in");
  }

  async function requestNewAccessToken(): Promise<RestoreResult> {
    let response: Response;
    try {
      response = await baseFetch(apiUrl("/api/auth/refresh"), { method: "POST" });
    } catch {
      if (status === "unknown") {
        update(null, "offline");
      }
      return "offline";
    }
    if (!response.ok) {
      update(null, "signed-out");
      return "unauthenticated";
    }
    await signIn(response);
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

  async function login(username: string, password: string): Promise<LoginResult> {
    const credentials: Schemas["LoginRequest"] = { username, password };
    let response: Response;
    try {
      response = await baseFetch(apiUrl("/api/auth/login"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(credentials),
      });
    } catch {
      return { kind: "server-error" };
    }
    if (response.ok) {
      await signIn(response);
      return { kind: "ok" };
    }
    if (response.status === 401) {
      return { kind: "bad-credentials" };
    }
    if (response.status === 423) {
      const locked = (await response.json()) as Schemas["LoginLockedError"];
      return { kind: "locked", lockedUntil: new Date(locked.lockedUntil) };
    }
    return { kind: "server-error" };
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

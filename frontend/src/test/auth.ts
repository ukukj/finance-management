import { http, HttpResponse } from "msw";

import type { components } from "@/api/schema.gen";

type Schemas = components["schemas"];

export function accessTokenIssued(accessToken: string) {
  return HttpResponse.json<Schemas["AccessTokenResponse"]>({ accessToken, expiresAt: "2026-11-29T10:30:00+09:00" });
}

export function refreshRejected() {
  return HttpResponse.json<Schemas["ApiError"]>(
    { code: "INVALID_REFRESH_TOKEN", message: "로그인 유지 토큰이 없거나 만료됨", fields: {} },
    { status: 401 },
  );
}

export function unauthorized() {
  return new HttpResponse(null, { status: 401 });
}

export function signedIn() {
  return http.post("/api/auth/refresh", () => accessTokenIssued("t1"));
}

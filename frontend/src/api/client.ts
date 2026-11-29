import createClient, { type Client } from "openapi-fetch";

import type { AuthSession } from "@/auth/session";

import type { paths } from "./schema.gen";

export type Api = Client<paths>;

export function createApi(session: AuthSession): Api {
  return createClient<paths>({ baseUrl: location.origin, fetch: session.fetch });
}

export function dataOrThrow<T>(result: { data?: T; response: Response }): T {
  if (result.data === undefined) {
    throw new Error(`API 요청 실패 (HTTP ${String(result.response.status)})`);
  }
  return result.data;
}

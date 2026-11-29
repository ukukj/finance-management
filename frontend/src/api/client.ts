import createClient, { type Client } from "openapi-fetch";

import type { AuthSession } from "@/auth/session";

import type { paths } from "./schema.gen";

export function createApi(session: AuthSession): Client<paths> {
  return createClient<paths>({ baseUrl: location.origin, fetch: session.fetch });
}

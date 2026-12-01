import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Route, Routes } from "react-router";

import { ApiContext } from "@/api/ApiContext";
import { createApi } from "@/api/client";
import { RequireAuth } from "@/auth/RequireAuth";
import type { AuthSession } from "@/auth/session";
import { DashboardPage } from "@/dashboard/DashboardPage";

import { createAppQueryCache } from "./queryClient";
import { routes } from "./routes";

const LoginPage = lazy(async () => ({ default: (await import("@/auth/LoginPage")).LoginPage }));
const InputPage = lazy(async () => ({ default: (await import("@/mirae/InputPage")).InputPage }));
const AccountsPage = lazy(async () => ({ default: (await import("@/accounts/AccountsPage")).AccountsPage }));
const WatchlistPage = lazy(async () => ({ default: (await import("@/watchlist/WatchlistPage")).WatchlistPage }));

export function App({ session }: { session: AuthSession }) {
  const [cache] = useState(createAppQueryCache);
  const api = useMemo(() => createApi(session), [session]);

  useEffect(
    () =>
      session.subscribe(() => {
        if (session.status === "signed-out") {
          void cache.clear();
        }
      }),
    [session, cache],
  );

  return (
    <PersistQueryClientProvider client={cache.queryClient} persistOptions={cache.persistOptions}>
      <ApiContext value={api}>
        <Routes>
          <Route
            path={routes.login}
            element={
              <Suspense>
                <LoginPage session={session} />
              </Suspense>
            }
          />
          <Route element={<RequireAuth session={session} />}>
            <Route path={routes.dashboard} element={<DashboardPage session={session} />} />
            <Route
              path={routes.input}
              element={
                <Suspense>
                  <InputPage />
                </Suspense>
              }
            />
            <Route
              path={routes.accounts}
              element={
                <Suspense>
                  <AccountsPage />
                </Suspense>
              }
            />
            <Route
              path={routes.watchlist}
              element={
                <Suspense>
                  <WatchlistPage />
                </Suspense>
              }
            />
          </Route>
        </Routes>
      </ApiContext>
    </PersistQueryClientProvider>
  );
}

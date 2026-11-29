import { Route, Routes } from "react-router";

import { LoginPage } from "@/auth/LoginPage";
import { RequireAuth } from "@/auth/RequireAuth";
import type { AuthSession } from "@/auth/session";

import { routes } from "./routes";

export function App({ session }: { session: AuthSession }) {
  return (
    <Routes>
      <Route path={routes.login} element={<LoginPage session={session} />} />
      <Route element={<RequireAuth session={session} />}>
        <Route path={routes.dashboard} element={<h1 className="p-4 text-2xl font-semibold">배당</h1>} />
      </Route>
    </Routes>
  );
}

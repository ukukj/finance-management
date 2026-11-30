import { useEffect, useSyncExternalStore } from "react";
import { Outlet, useNavigate } from "react-router";

import { routes } from "@/app/routes";

import type { AuthSession } from "./session";

export function RequireAuth({ session }: { session: AuthSession }) {
  const navigate = useNavigate();
  const status = useSyncExternalStore(session.subscribe, () => session.status);

  useEffect(() => {
    if (status === "unknown") {
      void session.restore();
    }
  }, [status, session]);

  useEffect(() => {
    if (status !== "offline") {
      return;
    }
    function retry() {
      void session.restore();
    }
    window.addEventListener("online", retry);
    return () => {
      window.removeEventListener("online", retry);
    };
  }, [status, session]);

  useEffect(() => {
    if (status === "signed-out") {
      void navigate(routes.login, { replace: true });
    }
  }, [status, navigate]);

  return status === "signed-in" || status === "offline" ? <Outlet /> : null;
}

import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router";

import { App } from "@/app/App";
import { routes } from "@/app/routes";
import { createAuthSession } from "@/auth/session";

export function renderDashboard() {
  return render(
    <MemoryRouter initialEntries={[routes.dashboard]}>
      <App session={createAuthSession()} />
    </MemoryRouter>,
  );
}

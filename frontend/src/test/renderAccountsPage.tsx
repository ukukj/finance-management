import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router";

import { App } from "@/app/App";
import { routes } from "@/app/routes";
import { createAuthSession } from "@/auth/session";

export function renderAccountsPage(path: string = routes.accounts) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App session={createAuthSession()} />
    </MemoryRouter>,
  );
}

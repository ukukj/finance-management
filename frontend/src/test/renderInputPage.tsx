import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router";

import { App } from "@/app/App";
import { routes } from "@/app/routes";
import { createAuthSession } from "@/auth/session";

export function renderInputPage() {
  return render(
    <MemoryRouter initialEntries={[routes.input]}>
      <App session={createAuthSession()} />
    </MemoryRouter>,
  );
}

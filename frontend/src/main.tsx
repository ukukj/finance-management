import "./index.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";

import { App } from "./app/App";
import { createAuthSession } from "./auth/session";

const container = document.getElementById("root");
if (container === null) {
  throw new Error("#root 요소가 없습니다.");
}

const session = createAuthSession();

createRoot(container).render(
  <StrictMode>
    <BrowserRouter>
      <App session={session} />
    </BrowserRouter>
  </StrictMode>,
);

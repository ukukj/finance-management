import { type SubmitEvent, useState } from "react";
import { useNavigate } from "react-router";

import { routes } from "@/app/routes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import type { AuthSession, LoginResult } from "./session";

const SERVER_ERROR = "서버 오류로 로그인하지 못했습니다. 잠시 뒤 다시 시도해 주세요.";

const lockTime = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function failureMessage(result: Exclude<LoginResult, { kind: "ok" }>): string {
  switch (result.kind) {
    case "bad-credentials":
      return "아이디 또는 비밀번호가 맞지 않습니다.";
    case "locked":
      return `로그인 시도가 많아 ${lockTime.format(result.lockedUntil)}까지 막혔습니다.`;
    case "server-error":
      return SERVER_ERROR;
  }
}

export function LoginPage({ session }: { session: AuthSession }) {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submit() {
    setSubmitting(true);
    try {
      const result = await session.login(username, password);
      if (result.kind === "ok") {
        void navigate(routes.dashboard, { replace: true });
        return;
      }
      setError(failureMessage(result));
    } catch {
      setError(SERVER_ERROR);
    } finally {
      setSubmitting(false);
    }
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    void submit();
  }

  return (
    <main className="mx-auto flex min-h-svh max-w-sm flex-col justify-center gap-6 p-4">
      <h1 className="text-2xl font-semibold">로그인</h1>
      <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
        <div className="flex flex-col gap-2">
          <Label htmlFor="username">아이디</Label>
          <Input
            id="username"
            autoComplete="username"
            required
            value={username}
            onChange={(event) => {
              setUsername(event.target.value);
            }}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="password">비밀번호</Label>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
            }}
          />
        </div>
        {error !== null && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" disabled={submitting}>
          로그인
        </Button>
      </form>
    </main>
  );
}

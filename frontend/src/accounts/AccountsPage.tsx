import { useId } from "react";
import { Link, useSearchParams } from "react-router";

import type { components } from "@/api/schema.gen";
import { routes } from "@/app/routes";
import { useOnline } from "@/app/useOnline";
import { buttonVariants } from "@/components/ui/button";

import { AccountInfoForm } from "./AccountInfoForm";
import { AddAccountForm } from "./AddAccountForm";
import { HoldingEditor } from "./HoldingEditor";
import { kindLabel } from "./kindLabel";
import { useAccounts } from "./useAccounts";

type AccountView = components["schemas"]["AccountView"];

function hasFailed(query: { isError: boolean; failureCount: number }): boolean {
  return query.isError || query.failureCount > 0;
}

function AccountSection({
  account,
  online,
  openSymbol,
}: {
  account: AccountView;
  online: boolean;
  openSymbol: string | null;
}) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-4 rounded-xl border p-4">
      <h2 id={titleId} className="text-lg font-semibold">
        {`${kindLabel(account.kind)} · ${account.name}`}
      </h2>
      {account.broker === "MIRAE" && <AccountInfoForm account={account} online={online} />}
      <HoldingEditor account={account} online={online} openSymbol={openSymbol} />
    </section>
  );
}

export function AccountsPage() {
  const online = useOnline();
  const accounts = useAccounts();
  const [params] = useSearchParams();
  const linkedAccount = params.get("account");
  const linkedSymbol = params.get("symbol");

  function content() {
    if (accounts.data === undefined) {
      return (
        <p className="text-sm text-muted-foreground">
          {hasFailed(accounts) ? "계좌를 불러오지 못했습니다." : "불러오는 중"}
        </p>
      );
    }
    return accounts.data.map((account) => (
      <AccountSection
        key={account.id}
        account={account}
        online={online}
        openSymbol={String(account.id) === linkedAccount ? linkedSymbol : null}
      />
    ));
  }

  return (
    <main className="mx-auto flex w-full max-w-240 flex-col gap-6 p-4">
      <header className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-semibold">계좌 관리</h1>
        {!online && <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium">오프라인</span>}
        <AddAccountForm online={online} />
        <Link to={routes.dashboard} className={buttonVariants({ variant: "outline" })}>
          배당
        </Link>
      </header>
      {content()}
    </main>
  );
}

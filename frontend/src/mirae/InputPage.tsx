import { Link } from "react-router";

import { useAccounts } from "@/accounts/useAccounts";
import { routes } from "@/app/routes";
import { useOnline } from "@/app/useOnline";
import { buttonVariants } from "@/components/ui/button";
import { useDashboard } from "@/dashboard/useDashboard";
import { seoulIsoDate } from "@/time/seoul";
import { useNow } from "@/time/useNow";

import { DepositDialog } from "./DepositDialog";
import { ExtraDividendDialog } from "./ExtraDividendDialog";
import { holdingLookup } from "./holdingLookup";
import { PendingList } from "./PendingList";
import { RecentEntries } from "./RecentEntries";
import { isMirae, usePendingDividends } from "./usePendingDividends";
import { useSavedPendings } from "./useSavedPendings";

function NoMiraeAccount() {
  return (
    <section className="flex flex-col items-start gap-2 rounded-xl border p-4 text-sm">
      <p>미래에셋 계좌가 없습니다.</p>
      <Link to={routes.accounts} className="font-medium text-primary underline underline-offset-4">
        계좌 추가
      </Link>
    </section>
  );
}

export function InputPage() {
  const online = useOnline();
  const today = seoulIsoDate(useNow());
  const accounts = useAccounts();
  const pending = usePendingDividends();
  const holdings = holdingLookup(useDashboard().data?.holdings);
  const savedPendings = useSavedPendings();
  const miraeAccounts = (accounts.data ?? []).filter(isMirae);
  const [firstAccount] = miraeAccounts;

  function content() {
    if (accounts.data === undefined) {
      return (
        <p className="text-sm text-muted-foreground">
          {pending.isError ? "미래에셋 확인 대기를 불러오지 못했습니다." : "불러오는 중"}
        </p>
      );
    }
    if (firstAccount === undefined) {
      return <NoMiraeAccount />;
    }
    return (
      <>
        <PendingList pending={pending} holdings={holdings} saved={savedPendings} today={today} online={online} />
        <div className="flex flex-wrap gap-2">
          <DepositDialog accounts={miraeAccounts} defaultAccountId={firstAccount.id} today={today} online={online} />
          <ExtraDividendDialog
            accounts={miraeAccounts}
            defaultAccountId={firstAccount.id}
            today={today}
            online={online}
          />
        </div>
        <RecentEntries
          accounts={miraeAccounts}
          holdings={holdings}
          online={online}
          onDividendDeleted={savedPendings.forgetDividend}
        />
      </>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-240 flex-col gap-6 p-4">
      <header className="flex items-center gap-2">
        <h1 className="mr-auto text-2xl font-semibold">입력</h1>
        {!online && <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium">오프라인</span>}
        <Link to={routes.dashboard} className={buttonVariants({ variant: "outline" })}>
          배당
        </Link>
      </header>
      {content()}
    </main>
  );
}

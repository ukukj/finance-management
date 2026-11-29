import { useState } from "react";
import { useNavigate } from "react-router";

import { routes } from "@/app/routes";
import { useOnline } from "@/app/useOnline";
import type { AuthSession } from "@/auth/session";
import { Button } from "@/components/ui/button";
import { usePendingDividends } from "@/mirae/usePendingDividends";
import { useManualSync } from "@/sync/useManualSync";
import { useNow } from "@/time/useNow";

import { earlyMonthPending, syncAlert } from "./derive";
import { EarlyMonthNotice } from "./EarlyMonthNotice";
import { HeaderMenu } from "./HeaderMenu";
import { Headline } from "./Headline";
import { HoldingList } from "./HoldingList";
import { MonthlyBars } from "./MonthlyBars";
import { PendingLink } from "./PendingLink";
import { StatusBanner } from "./StatusBanner";
import { SyncBar } from "./SyncBar";
import { TaxCards } from "./TaxCards";
import { useDashboard } from "./useDashboard";
import { useTaxCards } from "./useTaxCards";

function EmptyState({ online, failed }: { online: boolean; failed: boolean }) {
  if (!online) {
    return <p className="text-sm text-muted-foreground">오프라인이라 보여 줄 숫자가 아직 없습니다.</p>;
  }
  return <p className="text-sm text-muted-foreground">{failed ? "서버에 연결하지 못했습니다." : "불러오는 중"}</p>;
}

export function DashboardPage({ session }: { session: AuthSession }) {
  const navigate = useNavigate();
  const online = useOnline();
  const now = useNow();
  const dashboard = useDashboard();
  const sync = useManualSync();
  const taxCards = useTaxCards();
  const pendingDividends = usePendingDividends();
  const [logoutFailed, setLogoutFailed] = useState(false);
  const data = dashboard.data;
  const failed = dashboard.isError || dashboard.failureCount > 0;
  const pending = data === undefined ? null : earlyMonthPending(data.months, now);

  async function logout() {
    setLogoutFailed(false);
    try {
      await session.logout();
    } catch {
      setLogoutFailed(true);
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-240 flex-col gap-4 p-4">
      <StatusBanner
        offline={!online && data !== undefined}
        connectionFailed={online && failed && data !== undefined}
        syncAlert={data === undefined ? null : syncAlert(data.sync, now)}
        manualSyncFailure={sync.failedReason}
        logoutFailed={logoutFailed}
      />
      <header className="flex items-center gap-2">
        <h1 className="mr-auto text-2xl font-semibold">배당</h1>
        <Button
          variant="outline"
          disabled={!online}
          onClick={() => {
            void navigate(routes.input);
          }}
        >
          입력
        </Button>
        <HeaderMenu
          onLogout={() => {
            void logout();
          }}
        />
      </header>
      {data === undefined ? (
        <EmptyState online={online} failed={failed} />
      ) : (
        <>
          <SyncBar lastSucceededAt={data.sync.lastSucceededAt} online={online} sync={sync} />
          <Headline headline={data.headline} />
          {pending !== null && <EarlyMonthNotice pending={pending} online={online} sync={sync} />}
          <MonthlyBars months={data.months} />
          <PendingLink pending={pendingDividends} />
          <HoldingList holdings={data.holdings} />
          <TaxCards cards={taxCards.data} failed={taxCards.isError || taxCards.failureCount > 0} />
        </>
      )}
    </main>
  );
}

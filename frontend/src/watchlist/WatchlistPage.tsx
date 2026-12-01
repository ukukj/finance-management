import { useId } from "react";
import { Link } from "react-router";

import { routes } from "@/app/routes";
import { useOnline } from "@/app/useOnline";
import { buttonVariants } from "@/components/ui/button";

import { AddWatchlistForm } from "./AddWatchlistForm";
import { PrinciplesSection } from "./PrinciplesSection";
import { useWatchlist } from "./useWatchlist";
import { WatchlistCard } from "./WatchlistCard";

function hasFailed(query: { isError: boolean; failureCount: number }): boolean {
  return query.isError || query.failureCount > 0;
}

export function WatchlistPage() {
  const online = useOnline();
  const watchlist = useWatchlist();
  const listTitleId = useId();

  function items() {
    if (watchlist.data === undefined) {
      return (
        <p className="text-sm text-muted-foreground">
          {hasFailed(watchlist) ? "관심종목을 불러오지 못했습니다." : "불러오는 중"}
        </p>
      );
    }
    if (watchlist.data.length === 0) {
      return <p className="text-sm text-muted-foreground">추가한 관심종목이 없습니다.</p>;
    }
    return (
      <ul className="flex flex-col gap-4">
        {watchlist.data.map((item) => (
          <WatchlistCard key={item.id} item={item} online={online} />
        ))}
      </ul>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-240 flex-col gap-6 p-4">
      <header className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-semibold">관심종목</h1>
        {!online && <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium">오프라인</span>}
        <Link to={routes.dashboard} className={buttonVariants({ variant: "outline" })}>
          배당
        </Link>
      </header>
      <PrinciplesSection online={online} />
      <section aria-labelledby={listTitleId} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 id={listTitleId} className="text-lg font-semibold">
            보유 종목과의 상관계수
          </h2>
          <p className="text-xs text-muted-foreground">
            주간 종가 수익률 기준, 최근 3년(156주)까지. 겹치는 기간이 26주 미만이면 표본 부족으로 표시합니다.
          </p>
        </div>
        <AddWatchlistForm online={online} />
        {items()}
      </section>
    </main>
  );
}

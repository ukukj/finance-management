import { useId, useState } from "react";

import type { components } from "@/api/schema.gen";
import { Button } from "@/components/ui/button";

import { useWatchlistWrites } from "./useWatchlist";

type Schemas = components["schemas"];

function correlationText(correlation: Schemas["HoldingCorrelationView"]): string {
  const coefficient = correlation.coefficient ?? null;
  if (correlation.status === "OK" && coefficient !== null) {
    return `${coefficient.toFixed(2)} · ${String(correlation.weeks)}주`;
  }
  if (correlation.status === "FLAT") {
    return `계산 불가 · ${String(correlation.weeks)}주`;
  }
  return `표본 부족 · ${String(correlation.weeks)}주`;
}

export function WatchlistCard({ item, online }: { item: Schemas["WatchlistItemView"]; online: boolean }) {
  const writes = useWatchlistWrites();
  const titleId = useId();
  const [failure, setFailure] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const pricesUntil = item.pricesUntil ?? null;

  async function remove() {
    setDeleting(true);
    try {
      const result = await writes.deleteItem(item.id);
      if (!result.ok) {
        setFailure(result.message);
      }
    } finally {
      setDeleting(false);
    }
  }

  return (
    <li aria-labelledby={titleId} className="flex flex-col gap-3 surface p-4">
      <div className="flex items-start gap-2">
        <div className="mr-auto">
          <h3 id={titleId} className="font-semibold">
            {item.name}
          </h3>
          <p className="text-xs text-muted-foreground">
            {`${item.symbol} · ${pricesUntil === null ? "시세 없음" : `시세 ${pricesUntil}까지`}`}
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          aria-label={`${item.name} 삭제`}
          disabled={!online || deleting}
          onClick={() => {
            void remove();
          }}
        >
          삭제
        </Button>
      </div>
      {item.correlations.length === 0 ? (
        <p className="text-sm text-muted-foreground">비교할 보유 종목이 없습니다.</p>
      ) : (
        <table className="w-full text-sm">
          <caption className="sr-only">{`${item.name}와 보유 종목의 상관계수`}</caption>
          <thead className="sr-only">
            <tr>
              <th scope="col">보유 종목</th>
              <th scope="col">상관계수</th>
            </tr>
          </thead>
          <tbody>
            {item.correlations.map((correlation) => (
              <tr key={correlation.symbol} className="border-t first:border-t-0">
                <td className="py-1.5">{correlation.name}</td>
                <td className="py-1.5 text-right tabular-nums">{correlationText(correlation)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {failure !== null && (
        <p role="alert" className="text-sm text-destructive">
          {failure}
        </p>
      )}
    </li>
  );
}

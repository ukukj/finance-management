import { useQuery } from "@tanstack/react-query";
import { type SubmitEvent, useId, useState } from "react";

import { useApi } from "@/api/ApiContext";
import type { components } from "@/api/schema.gen";
import type { WriteFailure } from "@/api/writeResult";
import { Button } from "@/components/ui/button";
import { koreanUnitPreview } from "@/format/koreanUnit";
import { formatPerShare } from "@/format/money";
import { FieldPreview, LabeledInput } from "@/mirae/FieldError";

import { AddHoldingDialog } from "./AddHoldingDialog";
import { DeleteHoldingDialog } from "./DeleteHoldingDialog";
import { holdingsQuery } from "./holdingsQuery";
import { ProfileEditor } from "./ProfileEditor";
import { useAccountWrites } from "./useAccountWrites";

type Schemas = components["schemas"];
type AccountView = Schemas["AccountView"];
type HoldingView = Schemas["HoldingView"];

const quantityFormat = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 6 });

function needsDividendInfo(holding: HoldingView): boolean {
  return holding.profile == null;
}

function needsInfoFirst(holdings: readonly HoldingView[]): HoldingView[] {
  return [...holdings.filter(needsDividendInfo), ...holdings.filter((holding) => !needsDividendInfo(holding))];
}

function hasFailed(query: { isError: boolean; failureCount: number }): boolean {
  return query.isError || query.failureCount > 0;
}

function ProfileSummary({ holding }: { holding: HoldingView }) {
  const profile = holding.profile;
  if (profile == null) {
    return <span className="font-medium text-primary">배당 정보 필요</span>;
  }
  return (
    <span className="text-muted-foreground tabular-nums">
      {`주당 분배금 ${formatPerShare(profile.perShare, profile.currency)} · 지급 월 ${profile.payMonths.join("·")}월`}
    </span>
  );
}

function QuantityForm({ accountId, holding, online }: { accountId: number; holding: HoldingView; online: boolean }) {
  const writes = useAccountWrites();
  const [draft, setDraft] = useState<string | null>(null);
  const [failure, setFailure] = useState<WriteFailure | null>(null);
  const [saved, setSaved] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const value = draft ?? String(holding.quantity);
  const canSave = online && !submitting && value.trim() !== "";

  async function submit() {
    setSubmitting(true);
    try {
      const result = await writes.putHolding(accountId, holding.symbol, {
        name: holding.name,
        quantity: Number(value),
      });
      setFailure(result.ok ? null : result);
      setSaved(result.ok);
    } finally {
      setSubmitting(false);
    }
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    void submit();
  }

  return (
    <form className="flex flex-col gap-2" onSubmit={handleSubmit}>
      <div className="flex items-end gap-2">
        <LabeledInput
          label="수량"
          type="number"
          inputMode="decimal"
          step="any"
          className="w-36"
          value={value}
          onChange={(event) => {
            setDraft(event.target.value);
            setSaved(false);
          }}
          error={failure?.fields.quantity}
        />
        <Button type="submit" variant="outline" disabled={!canSave}>
          저장
        </Button>
        <p role="status" className="text-sm text-muted-foreground">
          {saved ? "저장했습니다." : null}
        </p>
      </div>
      <FieldPreview text={koreanUnitPreview(value, "주")} />
      {failure !== null && (
        <p role="alert" className="text-sm text-destructive">
          {failure.message}
        </p>
      )}
    </form>
  );
}

interface HoldingItemProps {
  accountId: number;
  holding: HoldingView;
  editable: boolean;
  online: boolean;
  onEditProfile: () => void;
  onDelete: () => void;
}

function HoldingItem({ accountId, holding, editable, online, onEditProfile, onDelete }: HoldingItemProps) {
  const nameId = useId();
  return (
    <li aria-labelledby={nameId} className="flex flex-col gap-2 border-b py-3 text-sm last:border-b-0">
      <p className="flex flex-wrap items-baseline gap-x-2">
        <span id={nameId} className="font-medium">
          {holding.name}
        </span>
        <span className="text-xs text-muted-foreground">{holding.symbol}</span>
        {editable && (
          <Button variant="ghost" size="sm" className="ml-auto" disabled={!online} onClick={onDelete}>
            지우기
          </Button>
        )}
      </p>
      {editable ? (
        <QuantityForm accountId={accountId} holding={holding} online={online} />
      ) : (
        <p className="tabular-nums">{`수량 ${quantityFormat.format(holding.quantity)}`}</p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <ProfileSummary holding={holding} />
        <Button variant="outline" size="sm" className="ml-auto" disabled={!online} onClick={onEditProfile}>
          고치기
        </Button>
      </div>
    </li>
  );
}

export function HoldingEditor({
  account,
  online,
  openSymbol,
}: {
  account: AccountView;
  online: boolean;
  openSymbol: string | null;
}) {
  const api = useApi();
  const titleId = useId();
  const holdings = useQuery(holdingsQuery(api, account.id));
  const [profileSymbol, setProfileSymbol] = useState(openSymbol);
  const [deleteSymbol, setDeleteSymbol] = useState<string | null>(null);
  const editable = account.broker === "MIRAE";
  const items = needsInfoFirst(holdings.data ?? []);
  const profileHolding = items.find((holding) => holding.symbol === profileSymbol);
  const deleteHolding = items.find((holding) => holding.symbol === deleteSymbol);

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <h3 id={titleId} className="text-sm font-medium">
          보유 종목
        </h3>
        {editable && (
          <AddHoldingDialog
            accountId={account.id}
            existingSymbols={holdings.data?.map((holding) => holding.symbol)}
            online={online}
          />
        )}
      </div>
      {holdings.data === undefined && (
        <p className="text-sm text-muted-foreground">
          {hasFailed(holdings) ? "보유 종목을 불러오지 못했습니다." : "불러오는 중"}
        </p>
      )}
      {holdings.data?.length === 0 && <p className="text-sm text-muted-foreground">보유 종목이 없습니다.</p>}
      <ul className="flex flex-col">
        {items.map((holding) => (
          <HoldingItem
            key={holding.symbol}
            accountId={account.id}
            holding={holding}
            editable={editable}
            online={online}
            onEditProfile={() => {
              setProfileSymbol(holding.symbol);
            }}
            onDelete={() => {
              setDeleteSymbol(holding.symbol);
            }}
          />
        ))}
      </ul>
      {profileHolding !== undefined && (
        <ProfileEditor
          key={profileHolding.symbol}
          accountId={account.id}
          toss={account.broker === "TOSS"}
          holding={profileHolding}
          online={online}
          onClose={() => {
            setProfileSymbol(null);
          }}
        />
      )}
      {editable && deleteHolding !== undefined && (
        <DeleteHoldingDialog
          key={deleteHolding.symbol}
          accountId={account.id}
          holding={deleteHolding}
          online={online}
          onClose={() => {
            setDeleteSymbol(null);
          }}
        />
      )}
    </section>
  );
}

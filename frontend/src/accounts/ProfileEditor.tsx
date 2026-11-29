import { type SubmitEvent, useId, useState } from "react";

import type { components } from "@/api/schema.gen";
import type { WriteFailure } from "@/api/writeResult";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { describedBy, FieldError, LabeledInput } from "@/mirae/FieldError";

import { useAccountWrites } from "./useAccountWrites";

type HoldingView = components["schemas"]["HoldingView"];

const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

const TOSS_NOTICE = "직접 넣은 값은 이 종목의 다음 배당이 들어오면 자동 추정으로 돌아갑니다.";

function unitOf(currency: string): string {
  return currency === "KRW" ? "원" : currency;
}

export interface ProfileEditorProps {
  accountId: number;
  toss: boolean;
  holding: HoldingView;
  online: boolean;
  onClose: () => void;
}

export function ProfileEditor({ accountId, toss, holding, online, onClose }: ProfileEditorProps) {
  const writes = useAccountWrites();
  const monthsErrorId = useId();
  const [perShare, setPerShare] = useState(holding.profile == null ? "" : String(holding.profile.perShare));
  const [months, setMonths] = useState<readonly number[]>(holding.profile?.payMonths ?? []);
  const [failure, setFailure] = useState<WriteFailure | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const canSave = online && !submitting && perShare.trim() !== "" && Number(perShare) > 0 && months.length > 0;

  function toggle(month: number) {
    setMonths((previous) =>
      previous.includes(month)
        ? previous.filter((chosen) => chosen !== month)
        : [...previous, month].sort((a, b) => a - b),
    );
  }

  async function submit() {
    setSubmitting(true);
    try {
      const result = await writes.putProfile(accountId, holding.symbol, {
        perShare: Number(perShare),
        payMonths: [...months],
      });
      if (!result.ok) {
        setFailure(result);
        return;
      }
      onClose();
    } finally {
      setSubmitting(false);
    }
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    void submit();
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>배당 정보</DialogTitle>
          <DialogDescription>{`${holding.name} (${holding.symbol})`}</DialogDescription>
        </DialogHeader>
        <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
          <LabeledInput
            label={`주당 분배금 (${unitOf(holding.currency)})`}
            type="number"
            inputMode="decimal"
            step="any"
            value={perShare}
            onChange={(event) => {
              setPerShare(event.target.value);
            }}
            error={failure?.fields.perShare}
          />
          <fieldset className="flex flex-col gap-2" {...describedBy(monthsErrorId, failure?.fields.payMonths)}>
            <legend className="mb-2 text-sm leading-none font-medium">지급 월</legend>
            <div className="grid grid-cols-6 gap-1.5">
              {MONTHS.map((month) => {
                const pressed = months.includes(month);
                return (
                  <Button
                    key={month}
                    type="button"
                    size="sm"
                    variant={pressed ? "default" : "outline"}
                    aria-pressed={pressed}
                    onClick={() => {
                      toggle(month);
                    }}
                  >
                    {`${String(month)}월`}
                  </Button>
                );
              })}
            </div>
            <FieldError id={monthsErrorId} message={failure?.fields.payMonths} />
          </fieldset>
          {toss && <p className="text-sm text-muted-foreground">{TOSS_NOTICE}</p>}
          {failure !== null && (
            <p role="alert" className="text-sm text-destructive">
              {failure.message}
            </p>
          )}
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>취소</DialogClose>
            <Button type="submit" disabled={!canSave}>
              저장
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

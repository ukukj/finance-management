import { type SubmitEvent, useState } from "react";

import type { WriteFailure } from "@/api/writeResult";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { koreanUnitPreview } from "@/format/koreanUnit";
import { LabeledInput } from "@/mirae/FieldError";

import { useAccountWrites } from "./useAccountWrites";

const DUPLICATE_SYMBOL = "이미 있는 종목입니다. 목록에서 수량을 고쳐 주세요.";

export function AddHoldingDialog({
  accountId,
  existingSymbols,
  online,
}: {
  accountId: number;
  existingSymbols: readonly string[] | undefined;
  online: boolean;
}) {
  const writes = useAccountWrites();
  const [open, setOpen] = useState(false);
  const [symbol, setSymbol] = useState("");
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState("");
  const [failure, setFailure] = useState<WriteFailure | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const trimmedSymbol = symbol.trim();
  const duplicate = existingSymbols?.includes(trimmedSymbol) ?? false;
  const canSave =
    online && !submitting && trimmedSymbol !== "" && !duplicate && name.trim() !== "" && quantity.trim() !== "";

  function start() {
    setSymbol("");
    setName("");
    setQuantity("");
    setFailure(null);
    setOpen(true);
  }

  async function submit() {
    setSubmitting(true);
    try {
      const result = await writes.putHolding(accountId, trimmedSymbol, {
        name: name.trim(),
        quantity: Number(quantity),
      });
      if (!result.ok) {
        setFailure(result);
        return;
      }
      setOpen(false);
    } finally {
      setSubmitting(false);
    }
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    void submit();
  }

  return (
    <>
      <Button variant="outline" size="sm" disabled={!online || existingSymbols === undefined} onClick={start}>
        종목 추가
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>종목 추가</DialogTitle>
          </DialogHeader>
          <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
            <LabeledInput
              label="종목코드"
              value={symbol}
              onChange={(event) => {
                setSymbol(event.target.value);
              }}
              error={duplicate ? DUPLICATE_SYMBOL : failure?.fields.symbol}
            />
            <LabeledInput
              label="이름"
              value={name}
              maxLength={100}
              onChange={(event) => {
                setName(event.target.value);
              }}
              error={failure?.fields.name}
            />
            <LabeledInput
              label="수량"
              type="number"
              inputMode="decimal"
              step="any"
              value={quantity}
              onChange={(event) => {
                setQuantity(event.target.value);
              }}
              preview={koreanUnitPreview(quantity, "주")}
              error={failure?.fields.quantity}
            />
            {failure !== null && (
              <p role="alert" className="text-sm text-destructive">
                {failure.message}
              </p>
            )}
            <DialogFooter>
              <Button type="submit" disabled={!canSave}>
                저장
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

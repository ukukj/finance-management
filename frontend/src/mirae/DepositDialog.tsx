import { type SubmitEvent, useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { koreanUnitPreview } from "@/format/koreanUnit";

import { AccountSelect } from "./AccountSelect";
import { LabeledInput } from "./FieldError";
import type { MiraeAccount } from "./usePendingDividends";
import { useLedgerWrites, type WriteResult } from "./useLedgerWrites";

type Failure = Extract<WriteResult, { ok: false }>;

export interface EntryDialogProps {
  accounts: readonly MiraeAccount[];
  defaultAccountId: number;
  today: string;
  online: boolean;
}

export function DepositDialog({ accounts, defaultAccountId, today, online }: EntryDialogProps) {
  const writes = useLedgerWrites();
  const [open, setOpen] = useState(false);
  const [accountId, setAccountId] = useState(defaultAccountId);
  const [date, setDate] = useState(today);
  const [amount, setAmount] = useState("");
  const [failure, setFailure] = useState<Failure | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function start() {
    setAccountId(defaultAccountId);
    setDate(today);
    setAmount("");
    setFailure(null);
    setOpen(true);
  }

  async function submit() {
    setSubmitting(true);
    try {
      const result = await writes.saveDeposit(accountId, { date, amount: Number(amount) });
      if (!result.ok) {
        setFailure(result);
        return;
      }
      setOpen(false);
      writes.refresh([accountId], ["deposit"]);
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
      <Button variant="outline" disabled={!online} onClick={start}>
        + 납입
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>납입</DialogTitle>
          </DialogHeader>
          <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
            <AccountSelect accounts={accounts} value={accountId} onChange={setAccountId} />
            <LabeledInput
              label="날짜"
              type="date"
              value={date}
              onChange={(event) => {
                setDate(event.target.value);
              }}
              error={failure?.fields.date}
            />
            <LabeledInput
              label="금액"
              type="number"
              inputMode="numeric"
              value={amount}
              onChange={(event) => {
                setAmount(event.target.value);
              }}
              preview={koreanUnitPreview(amount, "원")}
              error={failure?.fields.amount}
            />
            {failure !== null && (
              <p role="alert" className="text-destructive">
                {failure.message}
              </p>
            )}
            <DialogFooter>
              <Button type="submit" disabled={!online || submitting}>
                저장
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

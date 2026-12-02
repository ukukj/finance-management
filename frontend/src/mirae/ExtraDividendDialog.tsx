import { useQuery } from "@tanstack/react-query";
import { type SubmitEvent, useId, useState } from "react";

import { holdingsQuery } from "@/accounts/holdingsQuery";
import { useApi } from "@/api/ApiContext";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { koreanUnitPreview } from "@/format/koreanUnit";

import { AccountSelect } from "./AccountSelect";
import type { EntryDialogProps } from "./DepositDialog";
import { describedBy, FieldError, LabeledInput } from "./FieldError";
import { useLedgerWrites, type WriteResult } from "./useLedgerWrites";

type Failure = Extract<WriteResult, { ok: false }>;

export function ExtraDividendDialog({ accounts, defaultAccountId, today, online }: EntryDialogProps) {
  const api = useApi();
  const writes = useLedgerWrites();
  const symbolId = useId();
  const symbolErrorId = useId();
  const [open, setOpen] = useState(false);
  const [accountId, setAccountId] = useState(defaultAccountId);
  const [symbol, setSymbol] = useState<string | null>(null);
  const [date, setDate] = useState(today);
  const [amount, setAmount] = useState("");
  const [failure, setFailure] = useState<Failure | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const holdings = useQuery({ ...holdingsQuery(api, accountId), enabled: open });
  const symbolItems = (holdings.data ?? []).map((holding) => ({ value: holding.symbol, label: holding.name }));

  function start() {
    setAccountId(defaultAccountId);
    setSymbol(null);
    setDate(today);
    setAmount("");
    setFailure(null);
    setOpen(true);
  }

  async function submit(chosenSymbol: string) {
    setSubmitting(true);
    try {
      const result = await writes.saveDividend(accountId, { symbol: chosenSymbol, date, amount: Number(amount) });
      if (!result.ok) {
        setFailure(result);
        return;
      }
      setOpen(false);
      writes.refresh([accountId], ["dividend"]);
    } finally {
      setSubmitting(false);
    }
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (symbol !== null) {
      void submit(symbol);
    }
  }

  return (
    <>
      <Button variant="outline" disabled={!online} onClick={start}>
        + 예정에 없던 배당
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>예정에 없던 배당</DialogTitle>
          </DialogHeader>
          <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
            <AccountSelect
              accounts={accounts}
              value={accountId}
              onChange={(next) => {
                setAccountId(next);
                setSymbol(null);
              }}
            />
            <div className="flex flex-col gap-2">
              <Label htmlFor={symbolId}>종목</Label>
              <Select items={symbolItems} value={symbol} onValueChange={setSymbol}>
                <SelectTrigger id={symbolId} className="w-full" {...describedBy(symbolErrorId, failure?.fields.symbol)}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {symbolItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError id={symbolErrorId} message={failure?.fields.symbol} />
            </div>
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
              <Button type="submit" disabled={!online || submitting || symbol === null}>
                저장
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

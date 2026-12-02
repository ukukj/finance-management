import { type SubmitEvent, useId, useState } from "react";

import type { WriteFailure } from "@/api/writeResult";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { koreanUnitPreview } from "@/format/koreanUnit";
import { describedBy, FieldError, LabeledInput } from "@/mirae/FieldError";

import { emptyIsa, isaBody, isaComplete, IsaFields, type IsaValue } from "./IsaFields";
import { kindLabel } from "./kindLabel";
import { type PensionCreditBracket, pensionCreditBody, PensionCreditField } from "./PensionCreditField";
import { useAccountWrites } from "./useAccountWrites";

type NewKind = "ISA" | "PENSION_SAVINGS";

const kindItems: { value: NewKind; label: string }[] = [
  { value: "ISA", label: kindLabel("ISA") },
  { value: "PENSION_SAVINGS", label: kindLabel("PENSION_SAVINGS") },
];

function optionalAmount(value: string): number | undefined {
  return value.trim() === "" ? undefined : Number(value);
}

export function AddAccountForm({ online }: { online: boolean }) {
  const writes = useAccountWrites();
  const kindId = useId();
  const kindErrorId = useId();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<NewKind | null>(null);
  const [name, setName] = useState("");
  const [isa, setIsa] = useState<IsaValue>(emptyIsa);
  const [prior, setPrior] = useState("");
  const [contributed, setContributed] = useState("");
  const [bracket, setBracket] = useState<PensionCreditBracket | null>(null);
  const [failure, setFailure] = useState<WriteFailure | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const canSave = online && !submitting && kind !== null && name.trim() !== "" && (kind !== "ISA" || isaComplete(isa));

  function start() {
    setKind(null);
    setName("");
    setIsa(emptyIsa);
    setPrior("");
    setContributed("");
    setBracket(null);
    setFailure(null);
    setOpen(true);
  }

  async function submit(chosenKind: NewKind) {
    setSubmitting(true);
    try {
      const result = await writes.createAccount({
        kind: chosenKind,
        name: name.trim(),
        ...(chosenKind === "ISA" ? isaBody(isa) : {}),
        priorContributionTotal: optionalAmount(prior),
        contributedThisYear: optionalAmount(contributed),
        ...(chosenKind === "PENSION_SAVINGS" ? pensionCreditBody(bracket) : {}),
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
    if (kind !== null) {
      void submit(kind);
    }
  }

  return (
    <>
      <Button variant="outline" disabled={!online} onClick={start}>
        계좌 추가
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>계좌 추가</DialogTitle>
          </DialogHeader>
          <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
            <div className="flex flex-col gap-2">
              <Label htmlFor={kindId}>종류</Label>
              <Select items={kindItems} value={kind} onValueChange={setKind}>
                <SelectTrigger id={kindId} className="w-full" {...describedBy(kindErrorId, failure?.fields.kind)}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {kindItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError id={kindErrorId} message={failure?.fields.kind} />
            </div>
            <LabeledInput
              label="이름"
              value={name}
              maxLength={50}
              onChange={(event) => {
                setName(event.target.value);
              }}
              error={failure?.fields.name}
            />
            {kind === "ISA" && <IsaFields value={isa} onChange={setIsa} errors={failure?.fields ?? {}} />}
            {kind === "PENSION_SAVINGS" && (
              <PensionCreditField value={bracket} onChange={setBracket} error={failure?.fields.pensionCreditBracket} />
            )}
            <LabeledInput
              label="앱에 기록하지 않은 이전 납입액"
              type="number"
              inputMode="numeric"
              value={prior}
              onChange={(event) => {
                setPrior(event.target.value);
              }}
              preview={koreanUnitPreview(prior, "원")}
              error={failure?.fields.priorContributionTotal}
            />
            <LabeledInput
              label="올해 지금까지 납입액"
              type="number"
              inputMode="numeric"
              value={contributed}
              onChange={(event) => {
                setContributed(event.target.value);
              }}
              preview={koreanUnitPreview(contributed, "원")}
              error={failure?.fields.contributedThisYear}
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

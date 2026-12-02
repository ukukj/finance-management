import { type SubmitEvent, useId, useState } from "react";

import type { components } from "@/api/schema.gen";
import type { WriteFailure } from "@/api/writeResult";
import { Button } from "@/components/ui/button";
import { koreanUnitPreview } from "@/format/koreanUnit";
import { LabeledInput } from "@/mirae/FieldError";

import { isaBody, isaComplete, IsaFields, type IsaValue } from "./IsaFields";
import { type PensionCreditBracket, pensionCreditBody, PensionCreditField } from "./PensionCreditField";
import { useAccountWrites } from "./useAccountWrites";

type AccountView = components["schemas"]["AccountView"];

interface Draft {
  name: string;
  isa: IsaValue;
  prior: string;
  bracket: PensionCreditBracket | null;
}

function draftOf(account: AccountView): Draft {
  return {
    name: account.name,
    isa: {
      isaType: account.isaType ?? null,
      isaOpenDate: account.isaOpenDate ?? "",
      isaMaturityDate: account.isaMaturityDate ?? "",
    },
    prior: String(account.priorContributionTotal),
    bracket: account.pensionCreditBracket ?? null,
  };
}

export function AccountInfoForm({ account, online }: { account: AccountView; online: boolean }) {
  const writes = useAccountWrites();
  const titleId = useId();
  const [edits, setEdits] = useState<Partial<Draft>>({});
  const [failure, setFailure] = useState<WriteFailure | null>(null);
  const [saved, setSaved] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const draft: Draft = { ...draftOf(account), ...edits };
  const isIsa = account.kind === "ISA";
  const isPension = account.kind === "PENSION_SAVINGS";
  const canSave =
    online &&
    !submitting &&
    draft.name.trim() !== "" &&
    draft.prior.trim() !== "" &&
    (!isIsa || isaComplete(draft.isa));

  function edit(next: Partial<Draft>) {
    setEdits((previous) => ({ ...previous, ...next }));
    setSaved(false);
  }

  async function submit() {
    setSubmitting(true);
    try {
      const result = await writes.updateAccount(account.id, {
        name: draft.name.trim(),
        ...(isIsa ? isaBody(draft.isa) : {}),
        priorContributionTotal: Number(draft.prior),
        ...(isPension ? pensionCreditBody(draft.bracket) : {}),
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
    <section aria-labelledby={titleId} className="flex flex-col gap-3">
      <h3 id={titleId} className="text-sm font-medium">
        계좌 정보
      </h3>
      <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
        <LabeledInput
          label="이름"
          value={draft.name}
          maxLength={50}
          onChange={(event) => {
            edit({ name: event.target.value });
          }}
          error={failure?.fields.name}
        />
        {isIsa && (
          <IsaFields
            value={draft.isa}
            onChange={(isa) => {
              edit({ isa });
            }}
            errors={failure?.fields ?? {}}
          />
        )}
        {isPension && (
          <PensionCreditField
            value={draft.bracket}
            onChange={(bracket) => {
              edit({ bracket });
            }}
            error={failure?.fields.pensionCreditBracket}
          />
        )}
        <LabeledInput
          label="앱에 기록하지 않은 이전 납입액"
          type="number"
          inputMode="numeric"
          value={draft.prior}
          onChange={(event) => {
            edit({ prior: event.target.value });
          }}
          preview={koreanUnitPreview(draft.prior, "원")}
          error={failure?.fields.priorContributionTotal}
        />
        {failure !== null && (
          <p role="alert" className="text-sm text-destructive">
            {failure.message}
          </p>
        )}
        <div className="flex items-center gap-3">
          <Button type="submit" disabled={!canSave}>
            저장
          </Button>
          <p role="status" className="text-sm text-muted-foreground">
            {saved ? "저장했습니다." : null}
          </p>
        </div>
      </form>
    </section>
  );
}

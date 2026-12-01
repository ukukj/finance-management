import { type SubmitEvent, useState } from "react";

import type { WriteFailure } from "@/api/writeResult";
import { Button } from "@/components/ui/button";
import { LabeledInput } from "@/mirae/FieldError";

import { useWatchlistWrites } from "./useWatchlist";

export function AddWatchlistForm({ online }: { online: boolean }) {
  const writes = useWatchlistWrites();
  const [symbol, setSymbol] = useState("");
  const [failure, setFailure] = useState<WriteFailure | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const canAdd = online && !submitting && symbol.trim() !== "";

  async function add() {
    setSubmitting(true);
    try {
      const result = await writes.addItem(symbol.trim());
      if (!result.ok) {
        setFailure(result);
        return;
      }
      setFailure(null);
      setSymbol("");
    } finally {
      setSubmitting(false);
    }
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    void add();
  }

  return (
    <form className="flex flex-col gap-2" onSubmit={handleSubmit}>
      <div className="flex items-end gap-2">
        <div className="grow">
          <LabeledInput
            label="종목 코드"
            value={symbol}
            autoCapitalize="characters"
            onChange={(event) => {
              setSymbol(event.target.value);
            }}
            error={failure?.fields.symbol}
          />
        </div>
        <Button type="submit" disabled={!canAdd}>
          추가
        </Button>
      </div>
      {failure !== null && Object.keys(failure.fields).length === 0 && (
        <p role="alert" className="text-sm text-destructive">
          {failure.message}
        </p>
      )}
    </form>
  );
}

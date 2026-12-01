import { type SubmitEvent, useId, useState } from "react";

import type { WriteFailure } from "@/api/writeResult";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { describedBy, FieldError } from "@/mirae/FieldError";

import { usePrinciples, useWatchlistWrites } from "./useWatchlist";

const MAX_LENGTH = 5000;

function hasFailed(query: { isError: boolean; failureCount: number }): boolean {
  return query.isError || query.failureCount > 0;
}

export function PrinciplesSection({ online }: { online: boolean }) {
  const principles = usePrinciples();
  const writes = useWatchlistWrites();
  const titleId = useId();
  const textId = useId();
  const errorId = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const [failure, setFailure] = useState<WriteFailure | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const content = principles.data?.content;

  async function save(text: string) {
    setSubmitting(true);
    try {
      const result = await writes.putPrinciples(text);
      if (!result.ok) {
        setFailure(result);
        return;
      }
      setDraft(null);
    } finally {
      setSubmitting(false);
    }
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (draft !== null) {
      void save(draft);
    }
  }

  function saved() {
    if (content === undefined) {
      return (
        <p className="text-sm text-muted-foreground">
          {hasFailed(principles) ? "투자원칙을 불러오지 못했습니다." : "불러오는 중"}
        </p>
      );
    }
    if (content === "") {
      return <p className="text-sm text-muted-foreground">저장한 원칙이 없습니다.</p>;
    }
    return <p className="text-sm whitespace-pre-wrap">{content}</p>;
  }

  function editor(text: string) {
    return (
      <form className="flex flex-col gap-2" onSubmit={handleSubmit}>
        <Label htmlFor={textId}>원칙 본문</Label>
        <textarea
          id={textId}
          className="min-h-48 w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive dark:bg-input/30"
          value={text}
          maxLength={MAX_LENGTH}
          onChange={(event) => {
            setDraft(event.target.value);
          }}
          {...describedBy(errorId, failure?.fields.content)}
        />
        <FieldError id={errorId} message={failure?.fields.content} />
        {failure !== null && (
          <p role="alert" className="text-sm text-destructive">
            {failure.message}
          </p>
        )}
        <div className="flex gap-2">
          <Button type="submit" disabled={!online || submitting}>
            저장
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setDraft(null);
            }}
          >
            취소
          </Button>
        </div>
      </form>
    );
  }

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3 surface p-4">
      <div className="flex items-center gap-2">
        <h2 id={titleId} className="mr-auto text-lg font-semibold">
          투자원칙
        </h2>
        {draft === null && content !== undefined && (
          <Button
            variant="outline"
            size="sm"
            disabled={!online}
            onClick={() => {
              setFailure(null);
              setDraft(content);
            }}
          >
            편집
          </Button>
        )}
      </div>
      {draft === null ? saved() : editor(draft)}
    </section>
  );
}

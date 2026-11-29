import { useState } from "react";

import type { components } from "@/api/schema.gen";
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

import { useAccountWrites } from "./useAccountWrites";

type HoldingView = components["schemas"]["HoldingView"];

export function DeleteHoldingDialog({
  accountId,
  holding,
  online,
  onClose,
}: {
  accountId: number;
  holding: HoldingView;
  online: boolean;
  onClose: () => void;
}) {
  const writes = useAccountWrites();
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    setDeleting(true);
    try {
      const result = await writes.deleteHolding(accountId, holding.symbol);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      onClose();
    } finally {
      setDeleting(false);
    }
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
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>이 종목을 지울까요?</DialogTitle>
          <DialogDescription>{`${holding.name} (${holding.symbol})`}</DialogDescription>
        </DialogHeader>
        {error !== null && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>취소</DialogClose>
          <Button
            variant="destructive"
            disabled={!online || deleting}
            onClick={() => {
              void remove();
            }}
          >
            지우기
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

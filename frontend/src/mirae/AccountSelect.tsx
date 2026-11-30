import { useId } from "react";

import { kindLabel } from "@/accounts/kindLabel";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

import type { MiraeAccount } from "./usePendingDividends";

function accountLabel(account: MiraeAccount): string {
  return `${kindLabel(account.kind)} · ${account.name}`;
}

export function AccountSelect({
  accounts,
  value,
  onChange,
}: {
  accounts: readonly MiraeAccount[];
  value: number;
  onChange: (accountId: number) => void;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>계좌</Label>
      <Select
        items={accounts.map((account) => ({ value: account.id, label: accountLabel(account) }))}
        value={value}
        onValueChange={(next) => {
          if (next !== null) {
            onChange(next);
          }
        }}
      >
        <SelectTrigger id={id} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {accounts.map((account) => (
            <SelectItem key={account.id} value={account.id}>
              {accountLabel(account)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

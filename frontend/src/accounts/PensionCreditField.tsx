import { useId } from "react";

import type { components } from "@/api/schema.gen";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { describedBy, FieldError } from "@/mirae/FieldError";

export type PensionCreditBracket = NonNullable<components["schemas"]["AccountView"]["pensionCreditBracket"]>;

const bracketItems: { value: PensionCreditBracket; label: string }[] = [
  { value: "LOW_INCOME", label: "총급여 5,500만원 이하" },
  { value: "HIGH_INCOME", label: "총급여 5,500만원 초과" },
];

export function pensionCreditBody(bracket: PensionCreditBracket | null) {
  return bracket === null ? {} : { pensionCreditBracket: bracket };
}

export function PensionCreditField({
  value,
  onChange,
  error,
}: {
  value: PensionCreditBracket | null;
  onChange: (next: PensionCreditBracket | null) => void;
  error: string | undefined;
}) {
  const id = useId();
  const errorId = useId();
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>세액공제율 구간</Label>
      <Select items={bracketItems} value={value} onValueChange={onChange}>
        <SelectTrigger id={id} className="w-full" {...describedBy(errorId, error)}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {bracketItems.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <FieldError id={errorId} message={error} />
    </div>
  );
}

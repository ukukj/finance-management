import { useId } from "react";

import type { components } from "@/api/schema.gen";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { describedBy, FieldError, LabeledInput } from "@/mirae/FieldError";

type IsaType = NonNullable<components["schemas"]["AccountView"]["isaType"]>;

export interface IsaValue {
  isaType: IsaType | null;
  isaOpenDate: string;
  isaMaturityDate: string;
}

export const emptyIsa: IsaValue = { isaType: null, isaOpenDate: "", isaMaturityDate: "" };

const isaTypeItems: { value: IsaType; label: string }[] = [
  { value: "GENERAL", label: "일반형" },
  { value: "LOW_INCOME", label: "서민형" },
];

export function isaComplete(value: IsaValue): boolean {
  return value.isaType !== null && value.isaOpenDate !== "" && value.isaMaturityDate !== "";
}

export function isaBody(value: IsaValue) {
  return { isaType: value.isaType, isaOpenDate: value.isaOpenDate, isaMaturityDate: value.isaMaturityDate };
}

export function IsaFields({
  value,
  onChange,
  errors,
}: {
  value: IsaValue;
  onChange: (next: IsaValue) => void;
  errors: Record<string, string | undefined>;
}) {
  const typeId = useId();
  const typeErrorId = useId();
  return (
    <>
      <div className="flex flex-col gap-2">
        <Label htmlFor={typeId}>ISA 유형</Label>
        <Select
          items={isaTypeItems}
          value={value.isaType}
          onValueChange={(next) => {
            onChange({ ...value, isaType: next });
          }}
        >
          <SelectTrigger id={typeId} className="w-full" {...describedBy(typeErrorId, errors.isaType)}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {isaTypeItems.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <FieldError id={typeErrorId} message={errors.isaType} />
      </div>
      <LabeledInput
        label="가입일"
        type="date"
        value={value.isaOpenDate}
        onChange={(event) => {
          onChange({ ...value, isaOpenDate: event.target.value });
        }}
        error={errors.isaOpenDate}
      />
      <LabeledInput
        label="만기일"
        type="date"
        value={value.isaMaturityDate}
        onChange={(event) => {
          onChange({ ...value, isaMaturityDate: event.target.value });
        }}
        error={errors.isaMaturityDate}
      />
    </>
  );
}

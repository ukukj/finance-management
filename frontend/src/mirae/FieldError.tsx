import { type ComponentProps, useId } from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function FieldError({ id, message }: { id: string; message: string | undefined }) {
  if (message === undefined) {
    return null;
  }
  return (
    <p id={id} className="text-xs text-destructive">
      {message}
    </p>
  );
}

export function describedBy(id: string, message: string | undefined) {
  return message === undefined ? {} : { "aria-invalid": true, "aria-describedby": id };
}

export function LabeledInput({
  label,
  error,
  ...inputProps
}: { label: string; error: string | undefined } & ComponentProps<typeof Input>) {
  const id = useId();
  const errorId = useId();
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} {...inputProps} {...describedBy(errorId, error)} />
      <FieldError id={errorId} message={error} />
    </div>
  );
}

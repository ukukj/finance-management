import { Button } from "@/components/ui/button";
import { type AmountMode, useAmountMode } from "@/settings/amountMode";

const options: { mode: AmountMode; label: string }[] = [
  { mode: "gross", label: "세전" },
  { mode: "net", label: "세후" },
];

export function AmountModeToggle() {
  const [current, setMode] = useAmountMode();
  return (
    <div role="group" aria-label="금액 기준" className="inline-flex rounded-lg border p-0.5">
      {options.map(({ mode, label }) => (
        <Button
          key={mode}
          size="sm"
          variant={mode === current ? "secondary" : "ghost"}
          aria-pressed={mode === current}
          onClick={() => {
            setMode(mode);
          }}
        >
          {label}
        </Button>
      ))}
    </div>
  );
}

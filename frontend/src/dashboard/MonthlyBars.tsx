import { kindLabel } from "@/accounts/kindLabel";
import type { components } from "@/api/schema.gen";
import { formatKrw } from "@/format/money";
import { cn } from "@/lib/utils";
import { type AmountMode, pick, useAmountMode } from "@/settings/amountMode";

type Schemas = components["schemas"];
type AccountKind = Schemas["MonthSegment"]["accountKind"];

const TITLE = "월별 배당";
const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const CHART_HEIGHT = 100;
const COLUMN_WIDTH = 10;
const BAR_WIDTH = 6;

const kindColors: Record<AccountKind, { fill: string; stroke: string; swatch: string }> = {
  BROKERAGE: { fill: "fill-account-brokerage", stroke: "stroke-account-brokerage", swatch: "bg-account-brokerage" },
  ISA: { fill: "fill-account-isa", stroke: "stroke-account-isa", swatch: "bg-account-isa" },
  PENSION_SAVINGS: { fill: "fill-account-pension", stroke: "stroke-account-pension", swatch: "bg-account-pension" },
};

const legendKinds: AccountKind[] = ["BROKERAGE", "ISA", "PENSION_SAVINGS"];

interface StackedSegment {
  segment: Schemas["MonthSegment"];
  amount: number;
  y: number;
  height: number;
}

function monthTotal(bar: Schemas["MonthBar"], mode: AmountMode): number {
  return bar.segments.reduce((sum, segment) => sum + pick(segment.amount, mode), 0);
}

function stack(bar: Schemas["MonthBar"], mode: AmountMode, scale: number): StackedSegment[] {
  let top = CHART_HEIGHT;
  return bar.segments.map((segment) => {
    const amount = pick(segment.amount, mode);
    const height = amount * scale;
    top -= height;
    return { segment, amount, y: top, height };
  });
}

function segmentLabel(month: number, segment: Schemas["MonthSegment"], amount: number): string {
  const estimated = segment.actual ? "" : " 추정";
  return `${String(month)}월 ${kindLabel(segment.accountKind)} ${formatKrw(amount)}${estimated}`;
}

function Segment({ month, stacked }: { month: number; stacked: StackedSegment }) {
  const { segment, amount, y, height } = stacked;
  const colors = kindColors[segment.accountKind];
  const label = segmentLabel(month, segment, amount);
  return (
    <rect
      role="img"
      aria-label={label}
      x={(month - 1) * COLUMN_WIDTH + (COLUMN_WIDTH - BAR_WIDTH) / 2}
      y={y}
      width={BAR_WIDTH}
      height={height}
      className={segment.actual ? colors.fill : cn(colors.fill, colors.stroke)}
      fillOpacity={segment.actual ? 1 : 0.25}
      strokeDasharray={segment.actual ? undefined : "4 3"}
      strokeWidth={1.5}
      vectorEffect="non-scaling-stroke"
    >
      <title>{label}</title>
    </rect>
  );
}

function Legend() {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {legendKinds.map((kind) => (
        <li key={kind} className="flex items-center gap-1.5">
          <span aria-hidden className={cn("size-2.5 rounded-sm", kindColors[kind].swatch)} />
          {kindLabel(kind)}
        </li>
      ))}
      <li className="flex items-center gap-1.5">
        <span aria-hidden className="size-2.5 rounded-sm border border-dashed border-muted-foreground" />
        추정
      </li>
    </ul>
  );
}

export function MonthlyBars({ months }: { months: Schemas["MonthBar"][] }) {
  const [mode] = useAmountMode();
  const max = Math.max(0, ...months.map((bar) => monthTotal(bar, mode)));
  const scale = max === 0 ? 0 : CHART_HEIGHT / max;
  return (
    <section aria-label={TITLE} className="flex flex-col gap-3 surface p-4">
      <h2 className="text-sm font-medium">{TITLE}</h2>
      <div className="flex flex-col gap-1">
        <svg
          viewBox={`0 0 ${String(MONTHS.length * COLUMN_WIDTH)} ${String(CHART_HEIGHT)}`}
          preserveAspectRatio="none"
          className="h-40 w-full drop-shadow-[0_0_6px_oklch(0.75_0.12_185/0.45)]"
        >
          {months.map((bar) =>
            stack(bar, mode, scale).map((stacked) => (
              <Segment
                key={`${String(bar.month)}-${stacked.segment.accountKind}-${String(stacked.segment.actual)}`}
                month={bar.month}
                stacked={stacked}
              />
            )),
          )}
        </svg>
        <ol aria-hidden className="grid grid-cols-12 text-center text-xs text-muted-foreground tabular-nums">
          {MONTHS.map((month) => (
            <li key={month}>{month}</li>
          ))}
        </ol>
      </div>
      <Legend />
    </section>
  );
}

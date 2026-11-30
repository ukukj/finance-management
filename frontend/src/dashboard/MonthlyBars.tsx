import { useId, useState } from "react";

import { kindLabel } from "@/accounts/kindLabel";
import type { components } from "@/api/schema.gen";
import { formatKrw } from "@/format/money";
import { cn } from "@/lib/utils";
import { type AmountMode, pick, useAmountMode } from "@/settings/amountMode";
import { seoulToday } from "@/time/seoul";
import { useNow } from "@/time/useNow";

import { accountKinds, kindColors } from "./kindColors";
import { MonthDetail } from "./MonthDetail";

type Schemas = components["schemas"];

const TITLE = "월별 배당";
const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const CHART_HEIGHT = 100;
const COLUMN_WIDTH = 10;
const BAR_WIDTH = 6;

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
      {accountKinds.map((kind) => (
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
  const thisMonth = seoulToday(useNow()).month;
  const detailId = useId();
  const [selected, setSelected] = useState<number | null>(null);
  const max = Math.max(0, ...months.map((bar) => monthTotal(bar, mode)));
  const scale = max === 0 ? 0 : CHART_HEIGHT / max;
  const selectedBar =
    selected === null
      ? null
      : (months.find((bar) => bar.month === selected) ?? { month: selected, segments: [], items: [] });

  function toggle(month: number) {
    setSelected((previous) => (previous === month ? null : month));
  }

  return (
    <section aria-label={TITLE} className="flex flex-col gap-3 surface p-4">
      <h2 className="flex items-baseline justify-between gap-2 text-sm font-medium">
        {TITLE}
        <span className="text-xs font-normal text-muted-foreground">막대를 눌러 내역 보기</span>
      </h2>
      <div className="flex flex-col gap-1">
        <div className="relative">
          <svg
            viewBox={`0 0 ${String(MONTHS.length * COLUMN_WIDTH)} ${String(CHART_HEIGHT)}`}
            preserveAspectRatio="none"
            className="h-40 w-full drop-shadow-[0_0_6px_oklch(0.75_0.12_185/0.45)]"
          >
            {selected !== null && (
              <rect
                aria-hidden
                x={(selected - 1) * COLUMN_WIDTH + 0.5}
                y={0}
                width={COLUMN_WIDTH - 1}
                height={CHART_HEIGHT}
                rx={1.2}
                className="fill-primary/10 stroke-primary/45"
                strokeWidth={1}
                vectorEffect="non-scaling-stroke"
              />
            )}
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
          <div className="absolute inset-0 grid grid-cols-12">
            {MONTHS.map((month) => (
              <button
                key={month}
                type="button"
                aria-label={`${String(month)}월 내역`}
                aria-pressed={selected === month}
                aria-controls={selected === month ? detailId : undefined}
                className="cursor-pointer rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
                onClick={() => {
                  toggle(month);
                }}
              />
            ))}
          </div>
        </div>
        <ol aria-hidden className="grid grid-cols-12 text-center text-xs text-muted-foreground tabular-nums">
          {MONTHS.map((month) => (
            <li key={month} className={cn(selected === month && "font-bold text-primary")}>
              {month}
            </li>
          ))}
        </ol>
      </div>
      <Legend />
      {selectedBar !== null && <MonthDetail id={detailId} bar={selectedBar} thisMonth={thisMonth} mode={mode} />}
    </section>
  );
}

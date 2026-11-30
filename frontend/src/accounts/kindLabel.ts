import type { components } from "@/api/schema.gen";

type Schemas = components["schemas"];

export function kindLabel(kind: Schemas["MonthSegment"]["accountKind"]): "토스" | "ISA" | "연금저축" {
  switch (kind) {
    case "BROKERAGE":
      return "토스";
    case "ISA":
      return "ISA";
    case "PENSION_SAVINGS":
      return "연금저축";
  }
}

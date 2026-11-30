import type { components } from "@/api/schema.gen";

type AccountKind = components["schemas"]["MonthSegment"]["accountKind"];

export const kindColors: Record<AccountKind, { fill: string; stroke: string; swatch: string; border: string }> = {
  BROKERAGE: {
    fill: "fill-account-brokerage",
    stroke: "stroke-account-brokerage",
    swatch: "bg-account-brokerage",
    border: "border-account-brokerage",
  },
  ISA: {
    fill: "fill-account-isa",
    stroke: "stroke-account-isa",
    swatch: "bg-account-isa",
    border: "border-account-isa",
  },
  PENSION_SAVINGS: {
    fill: "fill-account-pension",
    stroke: "stroke-account-pension",
    swatch: "bg-account-pension",
    border: "border-account-pension",
  },
};

export const accountKinds: AccountKind[] = ["BROKERAGE", "ISA", "PENSION_SAVINGS"];

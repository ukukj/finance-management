import { useSyncExternalStore } from "react";

import type { components } from "@/api/schema.gen";

type Schemas = components["schemas"];

export type AmountMode = "gross" | "net";

const STORAGE_KEY = "amount-mode";
const listeners = new Set<() => void>();

export function pick(pair: Schemas["KrwPair"], mode: AmountMode): number {
  return pair[mode];
}

function readAmountMode(): AmountMode {
  return localStorage.getItem(STORAGE_KEY) === "net" ? "net" : "gross";
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function setAmountMode(mode: AmountMode): void {
  localStorage.setItem(STORAGE_KEY, mode);
  listeners.forEach((listener) => {
    listener();
  });
}

export function useAmountMode(): [AmountMode, (mode: AmountMode) => void] {
  return [useSyncExternalStore(subscribe, readAmountMode), setAmountMode];
}

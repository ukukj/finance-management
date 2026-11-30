import { type QueryClient, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";

import { useApi } from "@/api/ApiContext";
import { type Api, dataOrThrow } from "@/api/client";
import { queryKeys } from "@/api/queryKeys";
import type { components } from "@/api/schema.gen";
import { isSyncFinished } from "@/dashboard/derive";

type Schemas = components["schemas"];

const SYNC_POLL_INTERVAL_MS = 2_000;
const SYNC_POLL_TIMEOUT_MS = 120_000;

const FAILED_WITHOUT_REASON = "동기화 실패";

export interface ManualSync {
  start: () => void;
  running: boolean;
  failedReason: string | null;
}

type SyncOutcome =
  { kind: "finished"; latest: Schemas["SyncStatusView"] } | { kind: "rejected" } | { kind: "timed-out" };

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        resolve();
      },
      { once: true },
    );
  });
}

async function fetchLatest(api: Api, queryClient: QueryClient, signal: AbortSignal) {
  try {
    return await queryClient.query({
      queryKey: queryKeys.syncLatest,
      queryFn: async () => dataOrThrow(await api.GET("/api/sync/latest", { signal })),
      staleTime: 0,
    });
  } catch {
    return null;
  }
}

async function syncUntilFinished(
  api: Api,
  queryClient: QueryClient,
  before: Schemas["SyncStatusView"] | null,
  signal: AbortSignal,
): Promise<SyncOutcome> {
  const { response } = await api.POST("/api/sync", { signal });
  if (!response.ok) {
    return { kind: "rejected" };
  }
  const deadline = Date.now() + SYNC_POLL_TIMEOUT_MS;
  while (Date.now() < deadline) {
    await sleep(SYNC_POLL_INTERVAL_MS, signal);
    signal.throwIfAborted();
    const latest = await fetchLatest(api, queryClient, signal);
    signal.throwIfAborted();
    if (latest !== null && isSyncFinished(before, latest)) {
      return { kind: "finished", latest };
    }
  }
  return { kind: "timed-out" };
}

export function useManualSync(): ManualSync {
  const api = useApi();
  const queryClient = useQueryClient();
  const [running, setRunning] = useState(false);
  const [failedReason, setFailedReason] = useState<string | null>(null);
  const inFlight = useRef<AbortController | null>(null);

  useEffect(
    () => () => {
      inFlight.current?.abort();
    },
    [],
  );

  const start = useCallback(() => {
    if (inFlight.current !== null) {
      return;
    }
    const controller = new AbortController();
    inFlight.current = controller;
    const before = queryClient.getQueryData<Schemas["DashboardResponse"]>(queryKeys.dashboard)?.sync ?? null;
    setRunning(true);
    setFailedReason(null);

    void syncUntilFinished(api, queryClient, before, controller.signal)
      .then((outcome) => {
        if (outcome.kind === "rejected") {
          setFailedReason(FAILED_WITHOUT_REASON);
        }
        if (outcome.kind === "finished") {
          if (outcome.latest.lastStatus === "FAILED") {
            setFailedReason(outcome.latest.lastFailureReason ?? FAILED_WITHOUT_REASON);
          }
          void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setFailedReason(FAILED_WITHOUT_REASON);
        }
      })
      .finally(() => {
        inFlight.current = null;
        setRunning(false);
      });
  }, [api, queryClient]);

  return { start, running, failedReason };
}

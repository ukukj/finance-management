import type { SyncAlert } from "./derive";

const STALE_MESSAGE = "마지막 동기화가 36시간 넘게 지났습니다. 숫자가 최신이 아닐 수 있습니다.";
const NEVER_MESSAGE = "아직 동기화에 성공한 적이 없습니다.";

function syncAlertMessage(alert: SyncAlert): string | null {
  switch (alert?.kind) {
    case "failed":
      return alert.reason;
    case "stale":
      return STALE_MESSAGE;
    case "never":
      return NEVER_MESSAGE;
    case undefined:
      return null;
  }
}

export interface StatusBannerProps {
  offline: boolean;
  connectionFailed: boolean;
  syncAlert: SyncAlert;
  manualSyncFailure: string | null;
  logoutFailed: boolean;
}

export function StatusBanner({
  offline,
  connectionFailed,
  syncAlert,
  manualSyncFailure,
  logoutFailed,
}: StatusBannerProps) {
  const syncWarning = manualSyncFailure ?? syncAlertMessage(syncAlert);
  return (
    <div className="flex flex-col gap-2 empty:hidden">
      {syncWarning !== null && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive">
          {syncWarning}
        </p>
      )}
      {logoutFailed && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive">
          로그아웃하지 못했습니다. 연결을 확인하고 다시 시도해 주세요.
        </p>
      )}
      {offline && (
        <p role="status" className="rounded-lg bg-muted px-3 py-2 text-sm">
          오프라인이라 마지막으로 받은 숫자를 보여 줍니다.
        </p>
      )}
      {connectionFailed && (
        <p role="status" className="rounded-lg bg-muted px-3 py-2 text-sm">
          서버에 연결하지 못했습니다. 마지막으로 받은 숫자를 보여 줍니다.
        </p>
      )}
    </div>
  );
}

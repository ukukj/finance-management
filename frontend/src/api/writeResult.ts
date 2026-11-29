import { apiFailure } from "./apiError";

export type WriteResult = { ok: true } | { ok: false; message: string; fields: Record<string, string> };

export type WriteFailure = Extract<WriteResult, { ok: false }>;

export const SAVE_FAILED = "저장하지 못했습니다. 잠시 뒤 다시 시도해 주세요.";
export const DELETE_FAILED = "지우지 못했습니다. 잠시 뒤 다시 시도해 주세요.";

export async function settle(
  call: () => Promise<{ response: Response; error?: unknown }>,
  fallback: string,
): Promise<WriteResult> {
  try {
    const { response, error } = await call();
    if (response.ok) {
      return { ok: true };
    }
    const failure = apiFailure(response.status, error);
    return { ok: false, message: failure.message ?? fallback, fields: failure.fields };
  } catch {
    return { ok: false, message: fallback, fields: {} };
  }
}

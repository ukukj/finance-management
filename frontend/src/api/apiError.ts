export interface ApiFailure {
  message: string | null;
  fields: Record<string, string>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function fieldErrors(body: unknown): Record<string, string> {
  if (!isRecord(body) || !isRecord(body.fields)) {
    return {};
  }
  return Object.fromEntries(
    Object.entries(body.fields).filter((entry): entry is [string, string] => typeof entry[1] === "string"),
  );
}

function errorMessage(body: unknown): string | null {
  if (!isRecord(body) || typeof body.message !== "string" || body.message === "") {
    return null;
  }
  return body.message;
}

export function apiFailure(status: number, body: unknown): ApiFailure {
  if (status < 400 || status >= 500) {
    return { message: null, fields: {} };
  }
  return { message: errorMessage(body), fields: fieldErrors(body) };
}

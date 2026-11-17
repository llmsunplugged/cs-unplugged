// Type guards for untrusted data (localStorage, JSON embedded in a page).

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const isStringRecord = (value: unknown): value is Record<string, string> =>
  isRecord(value) && Object.values(value).every((v) => typeof v === "string");

/** The value of a JSON string literal such as `"a \"title\""`. */
export function parseJsonString(literal: string): string {
  const value: unknown = JSON.parse(literal);
  if (typeof value !== "string") throw new TypeError(`not a JSON string literal: ${literal}`);
  return value;
}

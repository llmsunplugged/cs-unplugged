// Type guards for untrusted data (localStorage).

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** The value of a JSON string literal such as `"a \"title\""`. */
export function parseJsonString(literal: string): string {
  const value: unknown = JSON.parse(literal);
  if (typeof value !== "string") throw new TypeError(`not a JSON string literal: ${literal}`);
  return value;
}

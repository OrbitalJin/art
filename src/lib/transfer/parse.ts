export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const asString = (value: unknown): string | null =>
  typeof value === "string" ? value : null;

export const asNumber = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

export const asBoolean = (value: unknown): boolean =>
  value === true;

export const asArray = (value: unknown): unknown[] =>
  Array.isArray(value) ? value : [];

/** Parse a file into its top-level object, rejecting anything else. */
export const readEnvelope = (text: string): Record<string, unknown> => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("That file is not valid JSON.");
  }

  if (!isRecord(parsed)) throw new Error("That file is not an Art export.");
  return parsed;
};

import type {
  MemoryDraft,
  MemoryItem,
  MemoryKind,
  MemoryPatch,
} from "@/lib/memory/types";

/** The add/edit dialog's flat string form. */
export interface MemoryFormValues {
  kind: MemoryKind;
  statement: string;
  detail: string;
  tags: string;
  subject: string;
  importance: 1 | 2 | 3;
  /** `YYYY-MM-DD`, empty for no expiry. */
  expires: string;
}

export const emptyForm = (statement = ""): MemoryFormValues => ({
  kind: "fact",
  statement,
  detail: "",
  tags: "",
  subject: "",
  importance: 2,
  expires: "",
});

export const formFromItem = (item: MemoryItem): MemoryFormValues => ({
  kind: item.kind,
  statement: item.statement,
  detail: item.detail ?? "",
  tags: item.tags.join(", "),
  subject: item.subject ?? "",
  importance: item.importance,
  expires: item.expiresAt ? isoDate(item.expiresAt) : "",
});

export const validateForm = (values: MemoryFormValues): string | null => {
  if (!values.statement.trim()) return "A memory needs a statement.";
  if (values.expires.trim() && expiryOf(values.expires) === undefined) {
    return "Use a valid date for the expiry.";
  }
  return null;
};

const isoDate = (timestamp: number): string => {
  const date = new Date(timestamp);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
};

const expiryOf = (value: string): number | undefined => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return undefined;
  const [, year, month, day] = match;
  const date = new Date(Number(year), Number(month) - 1, Number(day));
  // A date like 2026-02-31 rolls over; reject anything that does not round-trip.
  if (
    date.getFullYear() !== Number(year) ||
    date.getMonth() !== Number(month) - 1 ||
    date.getDate() !== Number(day)
  ) {
    return undefined;
  }
  return date.getTime();
};

const tagsOf = (value: string): string[] =>
  value
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);

export const draftFromForm = (values: MemoryFormValues): MemoryDraft => ({
  kind: values.kind,
  statement: values.statement.trim(),
  detail: values.detail.trim() || undefined,
  tags: tagsOf(values.tags),
  subject: values.subject.trim() || undefined,
  importance: values.importance,
  expiresAt: values.expires.trim() ? expiryOf(values.expires) : undefined,
});

export const patchFromForm = (values: MemoryFormValues): MemoryPatch => ({
  kind: values.kind,
  statement: values.statement.trim(),
  detail: values.detail.trim() || null,
  tags: tagsOf(values.tags),
  subject: values.subject.trim() || null,
  importance: values.importance,
  expiresAt: values.expires.trim() ? (expiryOf(values.expires) ?? null) : null,
});

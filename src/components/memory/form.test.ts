import { describe, expect, test } from "bun:test";
import {
  draftFromForm,
  emptyForm,
  formFromItem,
  patchFromForm,
  validateForm,
} from "./form";
import type { MemoryItem } from "@/lib/memory/types";

const NOW = 1_700_000_000_000;

const item = (overrides: Partial<MemoryItem> = {}): MemoryItem => ({
  id: "M-01",
  kind: "preference",
  statement: "Prefers train routes.",
  detail: "Avoids driving in cities.",
  tags: ["travel", "trains"],
  subject: "Travel",
  status: "active",
  origin: "stated",
  confidence: 1,
  importance: 2,
  pinned: false,
  createdAt: NOW,
  updatedAt: NOW,
  useCount: 0,
  ...overrides,
});

describe("memory form", () => {
  test("a statement is required", () => {
    expect(validateForm(emptyForm())).toBe("A memory needs a statement.");
    expect(validateForm({ ...emptyForm(), statement: "   " })).toBe(
      "A memory needs a statement.",
    );
    expect(validateForm({ ...emptyForm(), statement: "Lives in Kyoto." })).toBeNull();
  });

  test("malformed dates are rejected", () => {
    const values = { ...emptyForm(), statement: "Exam in June.", expires: "not-a-date" };
    expect(validateForm(values)).toBe("Use a valid date for the expiry.");
    expect(validateForm({ ...values, expires: "2026-06-01" })).toBeNull();
  });

  test("an item fills the form and back again", () => {
    const values = formFromItem(item());
    expect(values.statement).toBe("Prefers train routes.");
    expect(values.tags).toBe("travel, trains");
    expect(values.subject).toBe("Travel");
    expect(values.importance).toBe(2);

    const patch = patchFromForm(values);
    expect(patch.statement).toBe("Prefers train routes.");
    expect(patch.tags).toEqual(["travel", "trains"]);
    expect(patch.detail).toBe("Avoids driving in cities.");
    expect(patch.subject).toBe("Travel");
  });

  test("empty optional fields become undefined or null", () => {
    const values = emptyForm("Lives in Kyoto.");
    const draft = draftFromForm(values);
    expect(draft).toEqual({
      kind: "fact",
      statement: "Lives in Kyoto.",
      detail: undefined,
      tags: [],
      subject: undefined,
      importance: 2,
      expiresAt: undefined,
    });

    const patch = patchFromForm(values);
    expect(patch.detail).toBeNull();
    expect(patch.subject).toBeNull();
    expect(patch.expiresAt).toBeNull();
  });

  test("expiry parses to local midnight", () => {
    const patch = patchFromForm({
      ...emptyForm("Exam in June."),
      expires: "2026-06-01",
    });
    const date = new Date(patch.expiresAt as number);
    expect(date.getFullYear()).toBe(2026);
    expect(date.getMonth()).toBe(5);
    expect(date.getDate()).toBe(1);
  });
});

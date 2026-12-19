import { describe, expect, test } from "bun:test";
import { isSecretLike, isSensitive, rejectReason, SECRET_PATTERNS } from "./filters";
import type { MemoryDraft } from "./types";

const draft = (overrides: Partial<MemoryDraft> = {}): MemoryDraft => ({
  kind: "fact",
  statement: "Lives in Kyoto.",
  ...overrides,
});

describe("isSecretLike", () => {
  const secrets = [
    "my key is sk-1234567890abcdefghij",
    "token ghp_abcdefghijklmnopqrstuvwxyz0123456789",
    "slack xoxb-1234567890-abcdefghij",
    "password=hunter2",
    "Authorization: Bearer abcdefghijklmnop",
    "-----BEGIN PRIVATE KEY-----\nMIIE...\n-----END PRIVATE KEY-----",
    "card 4111 1111 1111 1111",
    "ssn 123-45-6789",
    "hash d41d8cd98f00b204e9800998ecf8427e",
  ];

  for (const text of secrets) {
    test(`rejects ${text.slice(0, 32)}`, () => {
      expect(isSecretLike(text)).toBe(true);
    });
  }

  const ordinary = [
    "Lives in Kyoto.",
    "Prefers train routes over driving.",
    "Works as a nurse at the local hospital.",
    "Training for a half marathon in April.",
    "Has two cats named Mochi and Yuzu.",
  ];

  for (const text of ordinary) {
    test(`accepts ${text.slice(0, 32)}`, () => {
      expect(isSecretLike(text)).toBe(false);
    });
  }

  test("exports the pattern list", () => {
    expect(SECRET_PATTERNS.length).toBeGreaterThan(0);
  });
});

describe("isSensitive", () => {
  const sensitive = [
    "Was diagnosed with diabetes last year.",
    "Takes medication for anxiety.",
    "Is 60k in debt.",
    "Is going through a divorce.",
    "Is Muslim and fasts in Ramadan.",
    "Voted for the liberal party.",
    "Is bisexual.",
    "Is waiting on a visa renewal.",
  ];

  for (const text of sensitive) {
    test(`flags ${text.slice(0, 32)}`, () => {
      expect(isSensitive(text)).toBe(true);
    });
  }

  const ordinary = [
    "Lives in Kyoto.",
    "Prefers train routes over driving.",
    "Works as a nurse.",
    "Training for a half marathon in April.",
  ];

  for (const text of ordinary) {
    test(`does not flag ${text.slice(0, 32)}`, () => {
      expect(isSensitive(text)).toBe(false);
    });
  }

  test("flags a sensitive tag", () => {
    expect(isSensitive("Has an appointment.", ["health"])).toBe(true);
  });
});

describe("rejectReason", () => {
  test("reports secrets before sensitivity", () => {
    expect(rejectReason(draft({ statement: "password=hunter2" }))).toContain(
      "secret",
    );
  });

  test("reports a secret in the detail too", () => {
    expect(
      rejectReason(draft({ statement: "Has a login.", detail: "sk-abcdefghijklmnopqrstuvwx" })),
    ).toContain("secret");
  });

  test("returns null for a normal draft", () => {
    expect(rejectReason(draft())).toBeNull();
  });
});

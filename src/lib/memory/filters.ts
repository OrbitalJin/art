import type { ShardDraft } from "./types";

/**
 * Patterns for material that must never become durable memory. Kept generous:
 * a false positive costs one rejected save, a false negative leaks a credential
 * into a local memory that is later sent to the gateway as prompt context.
 */
export const SECRET_PATTERNS: readonly RegExp[] = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/i,
  /\bsk-[A-Za-z0-9_-]{16,}\b/,
  /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b/,
  /\bgithub_pat_[A-Za-z0-9_]{20,}\b/,
  /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/,
  /\b(?:password|passwd|pwd|secret|api[_-]?key|token)\s*[=:]\s*\S+/i,
  /\bbearer\s+[A-Za-z0-9._~+/=-]{12,}/i,
  /\b\d{3}-\d{2}-\d{4}\b/,
  /\b(?:\d{4}[ -]?){3}\d{1,7}\b/,
  /\b[A-Fa-f0-9]{32,}\b/,
  /\b[A-Za-z0-9+/]{40,}={0,2}\b/,
];

/**
 * Topic words that make an item sensitive. Deliberately coarse: the cost is a
 * pending review, and pending items are never retrieved.
 */
export const SENSITIVE_TOPICS: readonly RegExp[] = [
  // health
  /\b(?:health|diagnos\w*|medication|meds|therapy|therapist|depress\w*|anxiety|adhd|autism|pregnan\w*|surgery|illness|disease|chronic|allerg\w*|disab\w*|addict\w*|sober|cancer|diabet\w*|hiv|std)\b/i,
  // finances
  /\b(?:finances?|financial|salary|income|debt|loan|mortgage|bankrupt\w*|savings|credit card|paycheck|investments?|taxes|broke)\b/i,
  // relationships
  /\b(?:relationship|relationships|girlfriend|boyfriend|partner|spouse|husband|wife|married|divorce\w*|dating|breakup|break-up|fianc\w*|affair)\b/i,
  // religion
  /\b(?:religion|religious|muslim|islam|christian|jewish|hindu|buddhist|catholic|church|mosque|synagogue|pray\w*|atheist)\b/i,
  // politics
  /\b(?:politics|political|voted|voting|election|democrat\w*|republican\w*|liberal|conservative)\b/i,
  // sexuality
  /\b(?:sexuality|sexual|gay|lesbian|bisexual|queer|transgender|trans woman|trans man|coming out|orientation)\b/i,
  // immigration
  /\b(?:immigration|immigrant|visa|citizenship|green card|asylum|deport\w*|permanent resident)\b/i,
];

export const isSecretLike = (text: string): boolean =>
  SECRET_PATTERNS.some((pattern) => pattern.test(text));

export const isSensitive = (text: string, tags: string[] = []): boolean => {
  const haystack = `${text} ${tags.join(" ")}`;
  return SENSITIVE_TOPICS.some((pattern) => pattern.test(haystack));
};

/** The readable reason a draft may not be stored, secret checks first. */
const evidenceText = (evidence: ShardDraft["evidence"]): string =>
  (evidence ?? []).map((entry) => entry.quote ?? "").join("\n");

export const rejectReason = (draft: ShardDraft): string | null => {
  const text = [
    draft.statement,
    draft.detail ?? "",
    evidenceText(draft.evidence),
    ...(draft.tags ?? []),
  ].join("\n");
  if (isSecretLike(text)) {
    return "This looks like a secret or credential, so it was not saved.";
  }
  return null;
};

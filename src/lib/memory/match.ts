import type { Shard } from "./types";

/** Lowercase, strip punctuation, and collapse whitespace for comparisons. */
export const normalizeText = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");

/** Unique lowercase terms from a query or passage. */
export const queryTerms = (text: string): string[] => [
  ...new Set(normalizeText(text).split(" ").filter(Boolean)),
];

export interface MatchOptions {
  /**
   * `"any"` qualifies a shard when one term matches, which suits a model's
   * synonym-bag query ("age birthday born birthdate"). `"all"` requires every
   * term, which suits the library's explicit search field.
   */
  mode?: "any" | "all";
}

export interface ShardMatch {
  matched: boolean;
  score: number;
  matchedTerms: string[];
}

/**
 * The one lexical matcher for memory. Retrieval, `shard_search`, and the
 * Memory page all call this so prompt, tool, and page cannot disagree about
 * whether a shard matches a query. Subject and tags outrank incidental prose
 * matches so the caller can rank without re-deriving relevance.
 */
const tokensOf = (text: string): string[] =>
  normalizeText(text).split(" ").filter(Boolean);

const hasTerm = (fieldTokens: string[], term: string): boolean =>
  fieldTokens.some(
    (token) => token === term || (term.length >= 4 && token.startsWith(term)),
  );

export const matchShard = (
  item: Shard,
  query: string,
  options: MatchOptions = {},
): ShardMatch => {
  const terms = queryTerms(query);
  if (terms.length === 0) {
    return { matched: true, score: 0, matchedTerms: [] };
  }

  const statement = tokensOf(item.statement);
  const detail = tokensOf(item.detail ?? "");
  const subject = tokensOf(item.subject ?? "");
  const tags = item.tags.map(tokensOf);

  let score = 0;
  const matchedTerms: string[] = [];

  for (const term of terms) {
    let termScore = 0;
    if (hasTerm(statement, term) || hasTerm(detail, term)) termScore += 2;
    if (subject.length > 0 && hasTerm(subject, term)) termScore += 6;
    for (const tag of tags) if (hasTerm(tag, term)) termScore += 3;
    if (termScore === 0) continue;
    matchedTerms.push(term);
    score += termScore;
  }

  const matched =
    options.mode === "all"
      ? matchedTerms.length === terms.length
      : matchedTerms.length > 0;

  return { matched, score, matchedTerms };
};

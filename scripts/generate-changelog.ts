import { execSync } from "child_process";
import { mkdirSync, writeFileSync } from "fs";
import { join } from "path";

interface ChangelogEntry {
  hash: string;
  type: string;
  scope: string | null;
  message: string;
  date: string;
}

interface VersionGroup {
  version: string;
  date: string;
  entries: ChangelogEntry[];
}

interface GitCommit {
  hash: string;
  shortHash: string;
  date: string;
  subject: string;
}

export interface ParsedSubject {
  type: string;
  scope: string | null;
  message: string;
}

// Curated by hand: each type here becomes a section in the changelog. Add new
// commit types here, and to the type lists in the changelog tab.
const CHANGELOG_TYPES = new Set([
  "feat",
  "fix",
  "perf",
  "refactor",
  "chore",
  "ci/cd",
]);

// Synonyms from before the `<type>(<scope>): <message>` convention. They exist
// only so older tags keep their entries; do not use them for new commits.
const LEGACY_CHANGELOG_TYPES = new Set([
  "fixed",
  "updated",
  "added",
  "tweaks",
  "semantics",
  "patch",
]);

// Commit types that belong to the repo but not to the user-facing changelog.
// They are skipped silently instead of tripping the "missing type" warning.
const HIDDEN_TYPES = new Set(["merge", "test", "style"]);

const KNOWN_TYPES = new Set([...CHANGELOG_TYPES, ...LEGACY_CHANGELOG_TYPES]);

// `<type>(<scope>): <message>` and the older `<type>: <message>`, both with an
// optional `!` breaking marker.
const SUBJECT_REGEX = /^([a-z][a-z/]*?)\s*(?:\(([^()]*)\))?!?\s*:\s*(.+)$/i;

const skippedSubjects = new Map<string, string[]>();

function run(command: string): string {
  return execSync(command, {
    encoding: "utf-8",
    cwd: process.cwd(),
    stdio: ["pipe", "pipe", "pipe"],
  }).trim();
}

function safeRun(command: string): string | null {
  try {
    return run(command);
  } catch {
    return null;
  }
}

function escapeArg(value: string): string {
  return `"${value.replace(/(["\\$`])/g, "\\$1")}"`;
}

export function parseCommitSubject(subject: string): ParsedSubject | null {
  const match = subject.trim().match(SUBJECT_REGEX);
  if (!match) return null;

  const type = match[1].toLowerCase();
  const scope = match[2]?.trim().toLowerCase() || null;
  const message = match[3].trim();

  if (!message) return null;

  return { type, scope, message };
}

export function isKnownType(type: string): boolean {
  return KNOWN_TYPES.has(type);
}

function recordSkipped({ type, scope, message }: ParsedSubject): void {
  // Unscoped subjects are leftovers from the old style, not new drift.
  if (!scope) return;

  const subjects = skippedSubjects.get(type) ?? [];
  subjects.push(`${type}(${scope}): ${message}`);
  skippedSubjects.set(type, subjects);
}

function printSkippedTypes(): void {
  if (skippedSubjects.size === 0) return;

  const lines = [...skippedSubjects].map(
    ([type, subjects]) =>
      `  ${type}: ${subjects.length} skipped, e.g. "${subjects[0]}"`,
  );

  console.warn(
    [
      "Commit types missing from the changelog.",
      "Add them to CHANGELOG_TYPES in scripts/generate-changelog.ts:",
      ...lines,
    ].join("\n"),
  );
}

function parseSemver(tag: string): [number, number, number] | null {
  const match = tag.match(/^v(\d+)\.(\d+)\.(\d+)$/);
  if (!match) return null;

  return [
    Number.parseInt(match[1], 10),
    Number.parseInt(match[2], 10),
    Number.parseInt(match[3], 10),
  ];
}

function compareTags(a: string, b: string): number {
  const av = parseSemver(a);
  const bv = parseSemver(b);

  if (!av || !bv) return a.localeCompare(b);

  if (av[0] !== bv[0]) return av[0] - bv[0];
  if (av[1] !== bv[1]) return av[1] - bv[1];
  return av[2] - bv[2];
}

function getVersionTags(): string[] {
  const raw = safeRun(`git tag --list "v*"`) ?? "";

  return raw
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .filter((tag) => parseSemver(tag) !== null)
    .sort(compareTags);
}

function getTagDate(tag: string): string {
  return safeRun(`git log -1 --format=%cs ${tag}`) || "Unknown";
}

function getCommitsInRange(range: string): GitCommit[] {
  const format = ["%H", "%h", "%cs", "%s"].join("%x1f") + "%x1e";
  const raw = safeRun(
    `git log --reverse --pretty=format:${escapeArg(format)} ${range}`,
  );

  if (!raw) return [];

  return raw
    .split("\x1e")
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((chunk) => {
      const [hash, shortHash, date, subject] = chunk.split("\x1f");

      return {
        hash: hash?.trim() ?? "",
        shortHash: shortHash?.trim() ?? "",
        date: date?.trim() ?? "",
        subject: subject?.trim() ?? "",
      };
    });
}

function commitsToEntries(
  commits: GitCommit[],
  reportSkipped = false,
): ChangelogEntry[] {
  const entries: ChangelogEntry[] = [];

  for (const commit of commits) {
    const parsed = parseCommitSubject(commit.subject);
    if (!parsed) continue;

    if (HIDDEN_TYPES.has(parsed.type)) continue;

    if (!isKnownType(parsed.type)) {
      if (reportSkipped) recordSkipped(parsed);
      continue;
    }

    entries.push({
      hash: commit.shortHash,
      type: parsed.type,
      scope: parsed.scope,
      message: parsed.message,
      date: commit.date,
    });
  }

  return entries.reverse();
}

function main() {
  const tags = getVersionTags();
  const output: VersionGroup[] = [];

  if (tags.length === 0) {
    const commits = getCommitsInRange("HEAD");
    const entries = commitsToEntries(commits, true);

    output.push({
      version: "Pre-release",
      date: "Initial",
      entries,
    });
  } else {
    const firstTag = tags[0];
    const preReleaseCommits = getCommitsInRange(`${firstTag}^@`);
    const preReleaseEntries = commitsToEntries(
      getCommitsInRange(`${firstTag} --not ${firstTag}^`),
    );

    const latestTag = tags[tags.length - 1];
    const unreleasedEntries = commitsToEntries(
      getCommitsInRange(`${latestTag}..HEAD`),
      true,
    );

    if (unreleasedEntries.length > 0) {
      output.push({
        version: "Unreleased",
        date: "Latest",
        entries: unreleasedEntries,
      });
    }

    for (let i = tags.length - 1; i >= 0; i--) {
      const currentTag = tags[i];
      const previousTag = i > 0 ? tags[i - 1] : null;

      let commits: GitCommit[];

      if (previousTag) {
        commits = getCommitsInRange(`${previousTag}..${currentTag}`);
      } else {
        commits = getCommitsInRange(currentTag);
      }

      output.push({
        version: currentTag.replace(/^v/, ""),
        date: getTagDate(currentTag),
        entries: commitsToEntries(commits),
      });
    }

    if (preReleaseCommits.length > 0 || preReleaseEntries.length > 0) {
      output.push({
        version: "Pre-release",
        date: "Initial",
        entries: preReleaseEntries,
      });
    }
  }

  printSkippedTypes();

  const publicDir = join(process.cwd(), "public");
  const changelogPath = join(publicDir, "changelog.json");

  mkdirSync(publicDir, { recursive: true });
  writeFileSync(changelogPath, JSON.stringify(output, null, 2), "utf-8");

  console.log(`Changelog written to ${changelogPath}`);
}

if (import.meta.main) {
  main();
}

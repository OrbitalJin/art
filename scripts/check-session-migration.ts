import { readFileSync } from "node:fs";
import { migrateSessionIndex } from "../src/lib/store/session/migrations";

/**
 * Checks the persisted session-index migration against fixtures, and against a
 * real store file when one is passed:
 *
 *   bun scripts/check-session-migration.ts --real ~/.local/share/<app>/sessions/index.json
 *
 * The migration is one-way, so this is cheap insurance before a release.
 */

let failures = 0;

const check = (ok: boolean, label: string) => {
  if (ok) {
    console.log(`  ok   ${label}`);
  } else {
    failures += 1;
    console.error(`  FAIL ${label}`);
  }
};

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

const session = (over: Record<string, unknown> = {}) => ({
  id: crypto.randomUUID(),
  title: "Session",
  accessMode: "confirm",
  groups: { exa_search: true, exa_fetch: true },
  modelId: "model-1",
  persona: "reflective",
  createdAt: 1,
  updatedAt: 2,
  ...over,
});

console.log("v2 → v3");
{
  const before = {
    activeId: "a",
    sessions: [
      session({ id: "a", type: "agent", groups: { plan: true, askUser: true } }),
      session({ id: "b", type: "chat" }),
      session({
        id: "c",
        type: "agent",
        groups: { files: true },
        folders: [{ id: "f1", name: "analysis", path: "/x" }],
      }),
    ],
  };
  const out = migrateSessionIndex(clone(before), 2);
  check(
    out.sessions?.every((meta) => !("type" in meta)) === true,
    "type removed from every session",
  );
  check(
    JSON.stringify(out.sessions?.[0].groups) ===
      JSON.stringify(before.sessions[0].groups),
    "groups preserved",
  );
  check(out.sessions?.[2].folders?.length === 1, "folders preserved");
  check(out.activeId === "a", "activeId preserved");
}

console.log("v1 → v3");
{
  const before = {
    sessions: [
      session({
        type: "agent",
        groups: {
          COMPOSIO_SEARCH_WEB: true,
          COMPOSIO_SEARCH_NEWS: true,
          gmail: true,
          googlesheets: true,
          plan: true,
        },
      }),
    ],
  };
  const out = migrateSessionIndex(clone(before), 1);
  const groups = out.sessions?.[0].groups as Record<string, boolean>;
  check(
    groups.exa_search === true && groups.exa_news === true,
    "Composio search ids remapped to Exa ids",
  );
  check(
    !("gmail" in groups) && !("googlesheets" in groups),
    "retired groups dropped",
  );
  check(groups.plan === true, "unrelated groups survive");
  check(!("type" in (out.sessions?.[0] ?? {})), "type removed");
}

console.log("already current");
{
  const before = { activeId: null, sessions: [session({ groups: {} })] };
  const out = migrateSessionIndex(clone(before), 3);
  check(
    JSON.stringify(out) === JSON.stringify(before),
    "v3 input is untouched",
  );
}

console.log("malformed input");
{
  const cases: unknown[] = [
    null,
    {},
    { sessions: null },
    { sessions: [null, 5, "x"] },
  ];
  let threw = false;
  for (const value of cases) {
    for (const version of [1, 2]) {
      try {
        migrateSessionIndex(clone(value), version);
      } catch {
        threw = true;
      }
    }
  }
  check(!threw, "null, empty, and non-array session lists do not throw");
}

const realFlag = process.argv.indexOf("--real");
if (realFlag !== -1) {
  const path = process.argv[realFlag + 1];
  console.log(`real store: ${path}`);
  const wrapper = JSON.parse(readFileSync(path, "utf8"));
  const entry = wrapper["session-index"] ?? wrapper;
  const before = clone(entry.state);
  const out = migrateSessionIndex(clone(entry.state), entry.version);
  check(
    out.sessions?.length === before.sessions?.length,
    `${out.sessions?.length ?? 0} sessions kept`,
  );
  check(
    out.sessions?.every((meta) => !("type" in meta)) === true,
    "every session untyped",
  );
  const fields = ["title", "groups", "folders", "accessMode", "modelId"];
  const changed = out.sessions?.filter((meta, index) => {
    const old = before.sessions?.[index];
    return (
      old &&
      fields.some(
        (field) =>
          JSON.stringify((old as Record<string, unknown>)[field]) !==
          JSON.stringify((meta as Record<string, unknown>)[field]),
      )
    );
  });
  check((changed?.length ?? 1) === 0, "no fields other than type changed");
}

if (failures > 0) {
  console.error(`\n${failures} check(s) failed`);
  process.exit(1);
}

console.log("\nall migration checks passed");

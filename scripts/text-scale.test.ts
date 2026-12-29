import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

/**
 * Text must use default Tailwind font-size utilities (text-xs, text-sm,
 * text-base, …). Arbitrary sizes and px font-size declarations bypass the
 * Font size setting or drift off the shared scale, so they are banned.
 */
const SRC_DIR = join(import.meta.dir, "..", "src");

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });

const textFiles = walk(SRC_DIR).filter(
  (path) => path.endsWith(".ts") || path.endsWith(".tsx") || path.endsWith(".css"),
);

const BANNED_TEXT_CLASSES: Array<[RegExp, string]> = [
  [/text-3xs\b|text-2xs\b/, "custom text-3xs/text-2xs token"],
  [/text-\[[^\]]*(?:px|rem|em|clamp\()[^\]]*\]/, "arbitrary text size"],
  [/\bscale-80\b/, "scale-80 text transform"],
];

const BANNED_CSS: Array<[RegExp, string]> = [
  [/\bfont-size\s*:/, "hardcoded CSS font-size"],
];

describe("text scale", () => {
  for (const [pattern, label] of BANNED_TEXT_CLASSES) {
    test(`no ${label} in src`, () => {
      const hits: string[] = [];
      for (const path of textFiles) {
        const source = readFileSync(path, "utf8");
        source.split("\n").forEach((line, index) => {
          if (pattern.test(line)) {
            hits.push(`${relative(SRC_DIR, path)}:${index + 1}: ${line.trim()}`);
          }
        });
      }
      expect(hits).toEqual([]);
    });
  }

  for (const [pattern, label] of BANNED_CSS) {
    test(`no ${label} in CSS`, () => {
      const hits: string[] = [];
      for (const path of textFiles.filter((file) => file.endsWith(".css"))) {
        const source = readFileSync(path, "utf8");
        source.split("\n").forEach((line, index) => {
          if (pattern.test(line)) {
            hits.push(`${relative(SRC_DIR, path)}:${index + 1}: ${line.trim()}`);
          }
        });
      }
      expect(hits).toEqual([]);
    });
  }
});

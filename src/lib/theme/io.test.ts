import { describe, expect, test } from "bun:test";
import {
  THEME_FILE_FORMAT,
  THEME_FILE_VERSION,
  exportThemeJson,
  parseThemeJson,
} from "./io";
import { THEME_TOKEN_KEYS, type Theme, type ThemeTokens } from "./types";

const tokens = (color: string): ThemeTokens =>
  Object.fromEntries(THEME_TOKEN_KEYS.map((key) => [key, color])) as ThemeTokens;

const theme = (overrides: Partial<Theme> = {}): Theme => ({
  id: "custom-test",
  name: "Test theme",
  description: "A palette for tests.",
  author: "Pony",
  light: tokens("#ffffff"),
  dark: tokens("#000000"),
  ...overrides,
});

const themeFile = (overrides: Record<string, unknown> = {}) => ({
  ...(JSON.parse(exportThemeJson(theme())) as Record<string, unknown>),
  ...overrides,
});

const parse = (data: unknown) => parseThemeJson(JSON.stringify(data));

describe("theme JSON export", () => {
  test("stamps the format and version and drops the local id", () => {
    const data = JSON.parse(exportThemeJson(theme())) as Record<string, unknown>;
    expect(data.format).toBe(THEME_FILE_FORMAT);
    expect(data.version).toBe(THEME_FILE_VERSION);
    expect(data.id).toBeUndefined();
    expect(data.light).toEqual(tokens("#ffffff"));
    expect(data.dark).toEqual(tokens("#000000"));
  });

  test("round-trips through the parser", () => {
    const original = theme();
    const parsed = parseThemeJson(exportThemeJson(original));
    expect(parsed.name).toBe(original.name);
    expect(parsed.description).toBe(original.description);
    expect(parsed.author).toBe(original.author);
    expect(parsed.light).toEqual(original.light);
    expect(parsed.dark).toEqual(original.dark);
    expect(parsed.id).toBe("");
  });
});

describe("theme JSON import", () => {
  test("falls back to the supplied name and omits blank metadata", () => {
    const data = themeFile();
    delete data.name;
    delete data.description;
    delete data.author;

    const parsed = parseThemeJson(JSON.stringify(data), "from-file");
    expect(parsed.name).toBe("from-file");
    expect(parsed.description).toBeUndefined();
    expect(parsed.author).toBeUndefined();
  });

  test("treats a missing version as version 1", () => {
    const data = themeFile();
    delete data.version;
    expect(parse(data).name).toBe("Test theme");
  });

  test("accepts a legacy export that predates the format marker", () => {
    const data = themeFile();
    delete data.format;
    expect(parse(data).light).toEqual(tokens("#ffffff"));
  });

  test("rejects JSON that is not an Art theme", () => {
    expect(() => parse({ hello: "world" })).toThrow("not an Art theme");
    expect(() =>
      parse(themeFile({ format: "some-other-format" })),
    ).toThrow("not an Art theme");
  });

  test("rejects a theme from a newer version", () => {
    expect(() => parse(themeFile({ version: THEME_FILE_VERSION + 1 }))).toThrow(
      "newer version",
    );
  });

  test("rejects an invalid version number", () => {
    expect(() => parse(themeFile({ version: "1" }))).toThrow("invalid version");
    expect(() => parse(themeFile({ version: 0 }))).toThrow("invalid version");
    expect(() => parse(themeFile({ version: 1.5 }))).toThrow("invalid version");
  });

  test("rejects a palette with a missing token", () => {
    const light = { ...tokens("#ffffff") } as Record<string, string>;
    delete light.border;
    expect(() =>
      parse({ ...themeFile(), light }),
    ).toThrow("light palette is missing border");
  });

  test("rejects a color set that is not an object", () => {
    expect(() => parse(themeFile({ dark: "#000000" }))).toThrow(
      'A theme needs a “dark” color set.',
    );
  });

  test("rejects values that are not colors or that reference other tokens", () => {
    expect(() =>
      parse({ ...themeFile(), light: { ...tokens("#ffffff"), primary: "" } }),
    ).toThrow("not a valid color");

    expect(() =>
      parse({
        ...themeFile(),
        light: { ...tokens("#ffffff"), primary: "var(--primary)" },
      }),
    ).toThrow("cannot use var() or url()");
  });

  test("rejects malformed JSON and non-object roots", () => {
    expect(() => parseThemeJson("{ nope")).toThrow("not valid JSON");
    expect(() => parseThemeJson("[]")).toThrow("must contain a JSON object");
  });
});

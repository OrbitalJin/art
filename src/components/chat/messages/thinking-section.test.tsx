import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { ThinkingSection } from "./thinking-section";
import { ThinkingMark, type ThinkingMarkVariant } from "./thinking-mark";
import { formatElapsed } from "@/hooks/use-elapsed";

const VARIANTS: ThinkingMarkVariant[] = ["relay", "morph", "orbit", "trace"];

describe("ThinkingSection", () => {
  test("a done fold loaded without timing keeps the Reasoning label", () => {
    const markup = renderToStaticMarkup(
      <ThinkingSection reasoning="first" status="done" />,
    );

    expect(markup).toContain('data-slot="thinking"');
    expect(markup.match(/Reasoning/g)).toHaveLength(1);
    expect(markup).not.toContain("Worked for");
    // The glyph only exists while the fold is live.
    expect(markup).not.toContain('data-slot="thinking-mark"');
    expect(markup).not.toContain("data-variant=");
  });

  test("a streaming fold shows the calm label, zero timer, and a live mark", () => {
    const markup = renderToStaticMarkup(
      <ThinkingSection reasoning="first" status="streaming" />,
    );

    expect(markup).toContain("Thinking");
    expect(markup).toContain("0s");
    expect(markup).not.toContain("Worked for");
    expect(markup).toContain('data-slot="thinking-mark"');
    expect(markup).toContain('data-live="true"');
    expect(markup).toMatch(/data-variant="(relay|morph|orbit|trace)"/);
    expect(markup).toContain("text-primary");
  });
});

describe("ThinkingMark", () => {
  for (const variant of VARIANTS) {
    test(`renders the ${variant} geometry`, () => {
      const markup = renderToStaticMarkup(
        <ThinkingMark variant={variant} live />,
      );

      expect(markup).toContain(`data-variant="${variant}"`);
      expect(markup).toContain("<svg");
      expect(markup).toContain("<circle");
      expect(markup).toContain("<line");
    });
  }
});

describe("formatElapsed", () => {
  test("formats seconds and minutes like the ledger", () => {
    expect(formatElapsed(4000)).toBe("4s");
    expect(formatElapsed(72000)).toBe("1m 12s");
    expect(formatElapsed(120000)).toBe("2m");
  });
});

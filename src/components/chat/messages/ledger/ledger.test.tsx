import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { FileText } from "lucide-react";
import type { ResolvedTool } from "@/components/chat/messages/tools/registry";
import type { ToolRendererEntry } from "@/components/chat/messages/tools/types";
import type { ToolCallBlock } from "@/lib/store/session/types";
import { Ledger } from "./ledger";

const row = (
  id: string,
  opts: {
    verb: string;
    outcome?: string;
    consequence?: "read" | "write";
    state?: ToolCallBlock["state"];
    input?: unknown;
  },
): ResolvedTool => {
  const entry: ToolRendererEntry = {
    icon: FileText,
    title: opts.verb,
    verb: opts.verb,
    consequence: opts.consequence ?? "read",
    outcome: () => opts.outcome,
  };
  const input = opts.input ?? {};
  const block: ToolCallBlock = {
    id,
    toolName: opts.verb.toLowerCase(),
    input,
    state: opts.state ?? "result",
  };
  return { entry, block, input, output: {}, surface: "ledger" };
};

describe("Ledger trace profile", () => {
  test("settled run is plain text and carries consequence counts", () => {
    const markup = renderToStaticMarkup(
      <Ledger
        run={[
          row("a", { verb: "List", outcome: "3 files" }),
          row("b", {
            verb: "Edit",
            outcome: "+2 −1",
            consequence: "write",
            input: { path: "notes/anniversary.md" },
          }),
        ]}
      />,
    );

    expect(markup).toContain("2 steps");
    expect(markup).toContain("1 file changed");
    expect(markup).not.toContain("ledger-live-mark");
    expect(markup.match(/data-slot="ledger-row"/g)).toHaveLength(2);
  });

  test("executing run shows the live header without a glyph", () => {
    const markup = renderToStaticMarkup(
      <Ledger
        run={[
          row("a", { verb: "List", outcome: "3 files" }),
          row("b", { verb: "Edit", state: "executing" }),
        ]}
      />,
    );

    expect(markup).not.toContain("ledger-live-mark");
    expect(markup).toContain("Working");
    expect(markup).toContain("step 2 of 2");
  });
});

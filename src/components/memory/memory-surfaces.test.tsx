import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import type { MemoryItem } from "@/lib/memory/types";
import { MemoryList } from "./memory-list";
import { MemoryInspector } from "./memory-inspector";
import { MemoryReviewQueue } from "./memory-review-queue";
import { MemoryFilters } from "./memory-filters";
import {
  MemoryEmptyLibrary,
  MemoryError,
  MemoryFilteredEmpty,
} from "./memory-states";

const NOW = 1_700_000_000_000;

const item = (overrides: Partial<MemoryItem> = {}): MemoryItem => ({
  id: "M-01",
  kind: "fact",
  statement: "Lives in Kyoto.",
  tags: [],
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

const noop = () => undefined;

describe("memory list", () => {
  test("shows a statement with its kind, source, and usage", () => {
    const markup = renderToStaticMarkup(
      <MemoryList
        items={[
          item({
            source: { manual: true },
            useCount: 3,
            lastUsedAt: NOW,
          }),
        ]}
        selectedId={null}
        onSelect={noop}
        onEdit={noop}
        onPin={noop}
        onForget={noop}
      />,
    );

    expect(markup).toContain("Lives in Kyoto.");
    expect(markup).toContain("Fact");
    expect(markup).toContain("Added manually");
    expect(markup).toContain("Used 3");
  });

  test("marks a pinned pending row", () => {
    const markup = renderToStaticMarkup(
      <MemoryList
        items={[item({ status: "pending", pinned: true })]}
        selectedId={null}
        onSelect={noop}
        onEdit={noop}
        onPin={noop}
        onForget={noop}
      />,
    );

    expect(markup).toContain("Pending");
    expect(markup).toContain('aria-label="Pinned"');
  });
});

describe("memory inspector", () => {
  const target = item({
    source: { sessionId: "s-1", messageId: "m-1" },
    useCount: 2,
    lastUsedAt: NOW,
    detail: "Moved from Tokyo in Dec.",
    subject: "Kyoto",
    tags: ["home"],
    importance: 3,
  });

  const related = [
    item({
      id: "M-02",
      kind: "event",
      statement: "Visiting Kyoto in spring.",
      subject: "Kyoto",
    }),
  ];

  const markup = renderToStaticMarkup(
    <MemoryRouter>
      <MemoryInspector
        item={target}
        related={related}
        onSelectRelated={noop}
        onPin={noop}
        onEdit={noop}
        onForget={noop}
      />
    </MemoryRouter>,
  );

  test("shows the statement, detail, and source link", () => {
    expect(markup).toContain("Lives in Kyoto.");
    expect(markup).toContain("Moved from Tokyo in Dec.");
    expect(markup).toContain("Chat session");
    expect(markup).toContain('href="/session/s-1"');
  });

  test("shows usage, scope, and the exact prompt line", () => {
    expect(markup).toContain("2 times");
    expect(markup).toContain("Global");
    expect(markup).toContain("- [M-01][fact] Lives in Kyoto. Moved from Tokyo in Dec.");
  });

  test("shows related memories", () => {
    expect(markup).toContain("Related");
    expect(markup).toContain("Visiting Kyoto in spring.");
  });
});

describe("pending review queue", () => {
  test("shows pending statements with the three review actions", () => {
    const markup = renderToStaticMarkup(
      <MemoryReviewQueue
        items={[item({ status: "pending", statement: "Has diabetes." })]}
        onKeep={noop}
        onEdit={noop}
        onDismiss={noop}
      />,
    );

    expect(markup).toContain("Pending review");
    expect(markup).toContain("Has diabetes.");
    expect(markup).toContain("Keep");
    expect(markup).toContain("Edit");
    expect(markup).toContain("No");
    expect(markup).toContain("never used until you keep");
  });
});

describe("memory filters", () => {
  test("marks the active filter and shows every count", () => {
    const markup = renderToStaticMarkup(
      <MemoryFilters
        filter="pending"
        onChange={noop}
        counts={{
          all: 5,
          fact: 2,
          preference: 1,
          person: 1,
          project: 0,
          event: 1,
          rule: 0,
          pending: 2,
        }}
      />,
    );

    expect(markup).toContain("Preferences");
    expect(markup).toContain("People");
    expect(markup).toContain("Projects");
    expect(markup).toContain("Events");
    expect(markup).toContain("Facts");
    expect(markup).toContain('aria-pressed="true"');
    expect(markup).toContain(">5<");
    expect(markup).toContain(">2<");
  });
});

describe("memory empty and error states", () => {
  test("the empty library explains how memory fills", () => {
    const markup = renderToStaticMarkup(<MemoryEmptyLibrary onAdd={noop} />);
    expect(markup).toContain("Nothing remembered yet");
    expect(markup).toContain("Add a memory");
    expect(markup).toContain("tell Art something worth keeping");
  });

  test("a filtered empty is distinct from an empty library", () => {
    const markup = renderToStaticMarkup(
      <MemoryFilteredEmpty filter="all" query="kyoto" onClear={noop} />,
    );
    expect(markup).toContain("No memories match");
    expect(markup).toContain("kyoto");
    expect(markup).toContain("Clear filters");
  });

  test("an empty review queue says there is nothing to review", () => {
    const markup = renderToStaticMarkup(
      <MemoryFilteredEmpty filter="pending" query="" onClear={noop} />,
    );
    expect(markup).toContain("Nothing to review");
  });

  test("a failed hydration is plain language and retryable", () => {
    const markup = renderToStaticMarkup(
      <MemoryError message="The memory file could not be read." onRetry={noop} />,
    );
    expect(markup).toContain("Memory could not load");
    expect(markup).toContain("The memory file could not be read.");
    expect(markup).toContain("Try again");
  });
});

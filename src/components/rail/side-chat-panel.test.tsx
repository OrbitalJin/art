import { describe, expect, test } from "bun:test";
import { Chat } from "@ai-sdk/react";
import { renderToStaticMarkup } from "react-dom/server";
import { FrameLayoutContext } from "@/layout/frame-context";
import type { SideChatState } from "@/contexts/chat-context";
import type { ChatUIMessage } from "@/lib/ai/chat/message-adapter";
import { SideChatPanel } from "./side-chat-panel";

const noop = () => {};
const frameLayout = {
  compact: false,
  sidebarOpen: true,
  inspectorOpen: true,
  setSidebarOpen: noop,
  setInspectorOpen: noop,
  toggleSidebar: noop,
  toggleInspector: noop,
};

const message = (
  id: string,
  role: "user" | "assistant",
  text: string,
  metadata: ChatUIMessage["metadata"] = {},
): ChatUIMessage =>
  ({
    id,
    role,
    parts: [{ type: "text", text, state: "done" }],
    metadata: { createdAt: 1, ...metadata },
  }) as ChatUIMessage;

const renderPanel = (sideChat: SideChatState) =>
  renderToStaticMarkup(
    <FrameLayoutContext.Provider value={frameLayout}>
      <SideChatPanel
        sideChat={sideChat}
        fallbackModelId="model-1"
        onClose={noop}
        onSend={() => false}
        onStop={noop}
      />
    </FrameLayoutContext.Provider>,
  );

const sideChatWith = (
  messages: ChatUIMessage[],
  overrides: Partial<SideChatState> = {},
): SideChatState => ({
  sessionId: "session-1",
  chat: new Chat<ChatUIMessage>({ id: "panel-test", messages }),
  seedCount: 0,
  savedRail: { open: true, section: "tools" },
  focusToken: 0,
  error: null,
  ...overrides,
});

describe("SideChatPanel", () => {
  test("renders the capsule header, empty state, and aside composer without a duplicate saved label", () => {
    const markup = renderPanel(sideChatWith([]));

    expect(markup).toContain("Side chat");
    expect(markup).toContain("Ephemeral");
    expect(markup).toContain(
      'aria-label="Read-only. Can read this chat, won&#x27;t change anything."',
    );
    expect(markup).toContain("Can read this chat, won&#x27;t change anything.");
    expect(markup).not.toContain("Not saved");
    expect(markup).toContain("Ask a quick aside.");
    expect(markup).toContain("/btw");
    expect(markup).toContain("Ask aside…");
    expect(markup).toContain('aria-label="Close side chat and discard it"');
    expect(markup).toContain('aria-label="Send aside"');
  });

  test("hides seed context and renders turns with copy, model, stopped, and inline error", () => {
    const messages = [
      message("seed-u", "user", "SEED USER"),
      message("seed-a", "assistant", "SEED ASSISTANT"),
      message("ask-u", "user", "a visible aside", {
        displayText: "a visible aside",
      }),
      message("answer-a", "assistant", "visible answer", {
        modelId: "model-2",
        status: "complete",
      }),
      message("stopped-a", "assistant", "partial answer", {
        modelId: "model-1",
        status: "aborted",
      }),
    ];
    const markup = renderPanel(
      sideChatWith(messages, { seedCount: 2, error: "Inline send error" }),
    );

    expect(markup).not.toContain("SEED USER");
    expect(markup).not.toContain("SEED ASSISTANT");
    expect(markup).toContain("a visible aside");
    expect(markup).toContain("visible answer");
    expect(markup).toContain("Copy");
    expect(markup).toContain("Voltaire");
    expect(markup).toContain("Stopped");
    expect(markup).toContain("Inline send error");
    expect(markup).not.toContain("Ask a quick aside.");
  });
});

import { describe, expect, test } from "bun:test";
import { Chat } from "@ai-sdk/react";
import { renderToStaticMarkup } from "react-dom/server";
import type { ChatUIMessage } from "@/lib/ai/chat/message-adapter";
import type { SideChatState, SideChatTarget } from "@/lib/sidechat/types";
import { SideChatPanel } from "./side-chat-panel";

const noop = () => {};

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

const target = (overrides: Partial<SideChatTarget> = {}): SideChatTarget => ({
  key: "session:session-1",
  title: "Side chat",
  subtitle: "Thread title",
  placeholder: "Ask a question…",
  starters: [
    "Summarize this thread",
    "Explain the last reply",
    "What should I do next?",
  ],
  fallbackModelId: "model-1",
  readOnly: true,
  isAvailable: () => true,
  create: () => null,
  guardError: () => null,
  send: async () => null,
  ...overrides,
});

const renderPanel = (
  sideChat: SideChatState,
  panelTarget: SideChatTarget = target(),
) =>
  renderToStaticMarkup(
    <SideChatPanel
      sideChat={sideChat}
      target={panelTarget}
      onClose={noop}
      onSend={() => false}
      onStop={noop}
    />,
  );

const sideChatWith = (
  messages: ChatUIMessage[],
  overrides: Partial<SideChatState> = {},
  panelTarget: SideChatTarget = target(),
): SideChatState => ({
  target: panelTarget,
  chat: new Chat<ChatUIMessage>({ id: "panel-test", messages }),
  seedCount: 0,
  visible: true,
  focusToken: 0,
  error: null,
  ...overrides,
});

describe("SideChatPanel", () => {
  test("renders the side chat header, empty state, and composer", () => {
    const markup = renderPanel(sideChatWith([]));

    expect(markup).toContain("Side chat");
    expect(markup).toContain("Thread title");
    expect(markup).not.toContain("Read-only · not saved");
    expect(markup).not.toContain("Not saved");
    expect(markup).toContain("Summarize this thread");
    expect(markup).toContain("Explain the last reply");
    expect(markup).toContain("What should I do next?");
    expect(markup).toContain("Ask about this context");
    expect(markup).toContain("This chat is ephemeral and will not be saved.");
    expect(markup).not.toContain("Pick a suggestion");
    expect(markup).not.toContain("Press 1–3");
    expect(markup).not.toContain("Context:");
    expect(markup).not.toContain("Aside");
    expect(markup).toContain("Ask a question…");
    expect(markup).toContain('aria-label="Discard side chat"');
    expect(markup).toContain(">Discard</button>");
    expect(markup).toContain('aria-label="Send message"');
  });

  test("takes title, subtitle, placeholder, starters, and model from the target", () => {
    const pageTarget = target({
      key: "page:page-1",
      title: "Quick chat",
      subtitle: "Page title",
      placeholder: "Ask about this page…",
      starters: ["Outline this page"],
      fallbackModelId: "model-2",
      readOnly: false,
    });
    const markup = renderPanel(
      sideChatWith([], {}, pageTarget),
      pageTarget,
    );

    expect(markup).toContain("Quick chat");
    expect(markup).toContain("Page title");
    expect(markup).toContain("Ask about this page…");
    expect(markup).not.toContain("Not saved");
    expect(markup).not.toContain("Read-only · not saved");
    expect(markup).toContain("Outline this page");
    expect(markup).not.toContain("Summarize this thread");
    expect(markup).not.toContain("Press 1");
    expect(markup).not.toContain("/btw reopens");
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
    expect(markup).not.toContain("Summarize this thread");
    expect(markup).not.toContain("This chat is ephemeral");
  });

  test("renders one reasoning fold above the reply", () => {
    const reasoningMessage = {
      id: "reasoning-a",
      role: "assistant",
      parts: [
        {
          type: "reasoning",
          text: "Because the column is text.",
          state: "done",
        },
        { type: "text", text: "It is stored as text.", state: "done" },
      ],
      metadata: { createdAt: 2, modelId: "model-1", status: "complete" },
    } as ChatUIMessage;

    const markup = renderPanel(
      sideChatWith([
        message("ask-u", "user", "why?"),
        reasoningMessage,
      ]),
    );

    expect(markup).toContain("Reasoning");
    const thinkingAt = markup.indexOf('data-slot="thinking"');
    const answerAt = markup.indexOf("It is stored as text.");
    expect(thinkingAt).toBeGreaterThan(-1);
    expect(answerAt).toBeGreaterThan(thinkingAt);
  });
});

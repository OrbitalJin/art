import { memo } from "react";
import type React from "react";
import {
  toolBlockOfPart,
  type ChatUIMessage,
} from "@/lib/ai/chat/message-adapter";
import { Renderer } from "./renderer";
import { ThinkingSection } from "./thinking-section";
import { resolveTool, type ResolvedTool } from "./tools/registry";
import { ToolCard } from "./tools/card";
import { fallbackSummaryText } from "./tools/shared";
import { MemoryCaptureGroup } from "./tools/renderers/memory/capture";
import { MemoryForgetToast } from "./tools/renderers/memory/forget";
import { Ledger } from "./ledger/ledger";
import { AskUserCard } from "@/components/chat/prompts/ask-user-card";
import { useQuestionStore } from "@/lib/store/use-question-store";
import {
  LEGACY_MEMORY_FORGET_TOOL_NAME,
  LEGACY_MEMORY_READ_TOOL_NAME,
  LEGACY_MEMORY_SAVE_TOOL_NAME,
  LEGACY_MEMORY_SEARCH_TOOL_NAME,
  SHARD_FORGET_TOOL_NAME,
  SHARD_READ_TOOL_NAME,
  SHARD_SAVE_TOOL_NAME,
  SHARD_SEARCH_TOOL_NAME,
} from "@/lib/ai/tools/memory";
import type { ToolCallBlock } from "@/lib/store/session/types";
import { splitMarkdownBlocks } from "@/lib/ai/stream/split-blocks";

// Renders streaming markdown one top-level block at a time so completed blocks
// are parsed once (and skipped by Renderer's memo) while only the trailing
// block re-parses as tokens arrive.
const StreamingMarkdown: React.FC<{ content: string }> = memo(({ content }) => {
  const { completed, tail } = splitMarkdownBlocks(content);

  return (
    <>
      {completed.map((block, index) => (
        <Renderer key={index} content={block} />
      ))}
      {tail && <Renderer key="tail" content={tail} streaming />}
    </>
  );
});
StreamingMarkdown.displayName = "StreamingMarkdown";

const InlineSummary: React.FC<{ text: string }> = ({ text }) => (
  <div className="opacity-90">
    <Renderer content={text} />
  </div>
);

interface Props {
  message: ChatUIMessage;
  streaming?: boolean;
}

/**
 * The transcript flow: prose, thinking, structured cards, and runs of tool
 * calls. Consecutive calls become one work ledger; questions keep their own
 * card in the flow, and result tools keep theirs.
 */
export const MessageBody: React.FC<Props> = ({ message, streaming }) => {
  const questions = useQuestionStore((state) => state.pending);
  const parts = message.parts;

  if (parts.length === 0) {
    if (!streaming) return null;
    return (
      <div className="mb-2 flex items-center gap-2 text-xs font-medium text-muted-foreground/60">
        <span className="size-1.5 animate-pulse rounded-full bg-emerald-500 motion-reduce:animate-none" />
        Thinking
      </div>
    );
  }

  const lastIndex = parts.length - 1;
  const nodes: React.ReactNode[] = [];
  let run: ResolvedTool[] = [];

  // Every capture in the message becomes one whisper at the end of the reply.
  // The per-block renderer cannot see its siblings, so grouping lives here.
  const isCapture = (block: ToolCallBlock): boolean =>
    block.toolName === SHARD_SAVE_TOOL_NAME ||
    block.toolName === LEGACY_MEMORY_SAVE_TOOL_NAME;
  const isForget = (block: ToolCallBlock): boolean =>
    block.toolName === SHARD_FORGET_TOOL_NAME ||
    block.toolName === LEGACY_MEMORY_FORGET_TOOL_NAME;
  // Looking something up is invisible. Only the reply and its recall hint stay.
  const isLookup = (block: ToolCallBlock): boolean =>
    block.toolName === SHARD_SEARCH_TOOL_NAME ||
    block.toolName === LEGACY_MEMORY_SEARCH_TOOL_NAME ||
    block.toolName === SHARD_READ_TOOL_NAME ||
    block.toolName === LEGACY_MEMORY_READ_TOOL_NAME;
  const captures: ToolCallBlock[] = parts
    .map((part) => toolBlockOfPart(part))
    .filter((block): block is ToolCallBlock => Boolean(block && isCapture(block)));

  // One ledger per run of consecutive tool calls. Text, thinking, cards, and
  // questions break the run.
  const flush = () => {
    if (run.length === 0) return;
    nodes.push(<Ledger key={`ledger-${run[0].block.id}`} run={run} />);
    run = [];
  };

  // Every run of reasoning parts becomes one fold. Step boundaries and the
  // memory tools that leave no surface do not break the run, because the
  // reader never saw a seam there.
  let reasoning: string[] = [];
  let reasoningStreaming = false;
  const flushReasoning = () => {
    if (reasoning.length === 0) return;
    nodes.push(
      <ThinkingSection
        key={`reason-${nodes.length}`}
        reasoning={reasoning.join("\n\n")}
        status={reasoningStreaming ? "streaming" : "done"}
      />,
    );
    reasoning = [];
    reasoningStreaming = false;
  };

  parts.forEach((part, index) => {
    if (part.type === "text") {
      if (!part.text.trim()) return;
      flushReasoning();
      flush();
      nodes.push(
        <div key={`text-${index}`} className="opacity-90">
          {streaming && index === lastIndex ? (
            <StreamingMarkdown content={part.text} />
          ) : (
            <Renderer content={part.text} />
          )}
        </div>,
      );
      return;
    }

    if (part.type === "reasoning") {
      flush();
      reasoning.push(part.text);
      if (streaming && index === lastIndex) reasoningStreaming = true;
      return;
    }

    // Everything else (files, step boundaries) is not part of the prose flow.
    const block = toolBlockOfPart(part);
    if (!block) return;

    // Saves are grouped into one whisper at the end of the reply.
    if (isCapture(block)) return;

    // A lookup leaves no surface. The recall hint carries what mattered.
    if (isLookup(block)) return;

    // Forgetting is a toast, not a row in the transcript.
    if (isForget(block)) {
      nodes.push(<MemoryForgetToast key={block.id} block={block} />);
      return;
    }

    // Anything the reader can see ends the current reasoning run.
    flushReasoning();

    const resolved = resolveTool(block);
    const { entry } = resolved;

    // The surface is resolved once in the registry; the flow only reads it.
    switch (resolved.surface) {
      case "inline": {
        const summary =
          entry.summary?.(resolved.input) ??
          fallbackSummaryText(resolved.input);
        if (!summary) return;
        flush();
        nodes.push(<InlineSummary key={`inline-${block.id}`} text={summary} />);
        return;
      }

      // The interactive card for a question still awaiting its answer. An
      // answered, skipped, or failed question resolves to `card` instead.
      case "question": {
        flush();
        const question = questions[block.id];
        if (question && question.status === "pending") {
          nodes.push(
            <AskUserCard
              key={`ask-${block.id}`}
              toolCallId={block.id}
              questions={question.questions}
              status={question.status}
              requestedAt={question.requestedAt}
            />,
          );
        }
        return;
      }

      // A framed first-class card in the prose flow.
      case "card":
        flush();
        nodes.push(<ToolCard key={block.id} resolved={resolved} />);
        return;

      // `bare` renders its own self-framed body. Without one it falls back to a
      // ledger row, as before.
      case "bare":
        if (entry.Detail) {
          const Detail = entry.Detail;
          flush();
          nodes.push(
            <Detail
              key={block.id}
              block={block}
              input={resolved.input}
              output={resolved.output}
            />,
          );
          return;
        }
        run.push(resolved);
        return;

      default:
        run.push(resolved);
    }
  });

  flushReasoning();
  flush();

  if (captures.length > 0) {
    nodes.push(
      <MemoryCaptureGroup
        key={`memory-capture-${captures[0].id}`}
        blocks={captures}
      />,
    );
  }

  return <div className="space-y-2">{nodes}</div>;
};

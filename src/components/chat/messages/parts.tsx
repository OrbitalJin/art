import { memo } from "react";
import type React from "react";
import type { MessagePart } from "@/lib/store/session/types";
import { Renderer } from "./renderer";
import { ThinkingSection } from "./thinking-section";
import { DONE_TOOL_NAME } from "@/lib/ai/tools/done";
import { resolveTool, type ResolvedTool } from "./tools/registry";
import { ToolCard } from "./tools/card";
import { getSummaryText } from "./tools/shared";
import { consequenceOf } from "./tools/ledger-line";
import { Ledger } from "./ledger/ledger";
import { AskUserCard } from "@/components/chat/prompts/ask-user-card";
import { useQuestionStore } from "@/lib/store/use-question-store";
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

const DoneSummary: React.FC<{ input: unknown }> = ({ input }) => {
  const summary = getSummaryText(input);
  if (!summary) return null;
  return (
    <div className="opacity-90">
      <Renderer content={summary} />
    </div>
  );
};

interface Props {
  parts: MessagePart[];
  streaming?: boolean;
}

/**
 * The transcript flow: prose, thinking, structured cards, and runs of tool
 * calls. Consecutive calls become one work ledger; questions keep their own
 * card in the flow, and result tools keep theirs.
 */
export const MessageParts: React.FC<Props> = ({ parts, streaming }) => {
  const questions = useQuestionStore((state) => state.pending);

  if (parts.length === 0) {
    if (!streaming) return null;
    return (
      <div className="mb-2 flex items-center gap-2 text-[12px] font-medium text-muted-foreground/60">
        <span className="size-1.5 animate-pulse rounded-full bg-emerald-500 motion-reduce:animate-none" />
        Thinking
      </div>
    );
  }

  const lastIndex = parts.length - 1;
  const nodes: React.ReactNode[] = [];
  let run: ResolvedTool[] = [];

  // One ledger per run of consecutive tool calls. Text, thinking, cards, and
  // questions break the run.
  const flush = () => {
    if (run.length === 0) return;
    nodes.push(<Ledger key={`ledger-${run[0].block.id}`} run={run} />);
    run = [];
  };

  parts.forEach((part, index) => {
    if (part.type === "text") {
      if (!part.text.trim()) return;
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
      nodes.push(
        <ThinkingSection
          key={`reason-${index}`}
          reasoning={part.text}
          status={streaming && index === lastIndex ? "streaming" : "done"}
        />,
      );
      return;
    }

    if (part.toolName === DONE_TOOL_NAME) {
      if (!getSummaryText(part.input)) return;
      flush();
      nodes.push(<DoneSummary key={`done-${part.id}`} input={part.input} />);
      return;
    }

    const resolved = resolveTool(part);
    const { entry } = resolved;
    const consequence = consequenceOf(entry);

    // Questions live in the flow while they are waiting. Once answered their
    // content is in the tool result, so the card goes away.
    if (consequence === "ask") {
      flush();
      const question = questions[part.id];
      if (question && question.status === "pending") {
        nodes.push(
          <AskUserCard
            key={`ask-${part.id}`}
            toolCallId={part.id}
            questions={question.questions}
            status={question.status}
            requestedAt={question.requestedAt}
          />,
        );
      }
      return;
    }

    // Generative UI: a tool declares its surface. `card` becomes a framed
    // first-class card in the prose flow; `bare` renders its own self-framed
    // body.
    if (entry.surface === "card") {
      flush();
      nodes.push(<ToolCard key={part.id} resolved={resolved} />);
      return;
    }

    if (entry.surface === "bare" && entry.Detail) {
      const Detail = entry.Detail;
      flush();
      nodes.push(
        <Detail
          key={part.id}
          block={part}
          input={resolved.input}
          output={resolved.output}
        />,
      );
      return;
    }

    run.push(resolved);
  });

  flush();

  return <div className="space-y-2">{nodes}</div>;
};

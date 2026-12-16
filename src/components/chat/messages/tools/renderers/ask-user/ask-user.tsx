import { Fragment, type FC } from "react";
import { Circle, CircleCheck, MessageCircleQuestion } from "lucide-react";
import type { z } from "zod";
import { cn } from "@/lib/utils";
import type { ToolCallBlock } from "@/lib/store/session/types";
import {
  ASK_USER_TOOL_NAME,
  askUserToolSchemas,
  questionMeta,
  type AskUserAnswer,
} from "@/lib/ai/tools/ask-user";
import {
  Trace,
  TraceDescription,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@/components/ui/trace";
import {
  EmptyNote,
  ErrorNote,
  ResultBadge,
  SummaryRow,
  SummaryText,
  formatCount,
} from "../../shared";
import { defineRenderer, type RendererProps } from "../../types";

const askUserSchema = askUserToolSchemas[ASK_USER_TOOL_NAME];
type AskUserInput = z.infer<(typeof askUserSchema)["input"]>;
type AskUserOutput = z.infer<(typeof askUserSchema)["output"]>;

const chosenIconClasses = "text-emerald-600/90 dark:text-emerald-400/90";

const hasAnswer = (answer: AskUserAnswer): boolean =>
  answer.selected.length > 0 || Boolean(answer.custom);

const givenOf = (answer: AskUserAnswer): string =>
  [...answer.selected, answer.custom].filter(Boolean).join(", ");

const OptionLine: FC<{
  label: string;
  description: string | null;
  chosen: boolean;
  answered: boolean;
}> = ({ label, description, chosen, answered }) => (
  <TraceLine className="pl-6">
    <TraceIcon>
      {chosen ? <CircleCheck className={chosenIconClasses} /> : <Circle />}
    </TraceIcon>
    <TraceTitle
      className={cn(
        chosen && "text-foreground/90",
        answered && !chosen && "text-muted-foreground/45",
      )}
    >
      {label}
    </TraceTitle>
    {description ? <TraceDescription>{description}</TraceDescription> : null}
  </TraceLine>
);

const AnswerBadge: FC<{
  block: ToolCallBlock;
  output: AskUserOutput | null;
  questionCount: number;
}> = ({ block, output, questionCount }) => {
  if (block.state === "error") {
    return <ResultBadge tone="error">failed</ResultBadge>;
  }

  if (block.state === "executing") return <ResultBadge>waiting</ResultBadge>;

  if (output?.skipped) return <ResultBadge>skipped</ResultBadge>;

  const answered = (output?.answers ?? []).filter(hasAnswer);
  if (answered.length === 0) return null;

  if (questionCount > 1) {
    return (
      <ResultBadge tone="success">
        {formatCount(answered.length, "answer")}
      </ResultBadge>
    );
  }

  return <ResultBadge tone="success">{givenOf(answered[0])}</ResultBadge>;
};

const Summary: FC<RendererProps<AskUserInput, AskUserOutput>> = ({
  block,
  input,
  output,
}) => {
  const questions = input?.questions ?? [];
  const first = questions[0];
  const text = first?.header ?? first?.question ?? null;

  return (
    <SummaryRow>
      {text ? <SummaryText title={text}>{text}</SummaryText> : null}
      <AnswerBadge
        block={block}
        output={output}
        questionCount={questions.length}
      />
    </SummaryRow>
  );
};

/** The failure the call reported; an error block carries it as its output. */
const failureOf = (output: unknown): string =>
  typeof output === "string" && output.trim() ? output : "Tool call failed";

const Detail: FC<RendererProps<AskUserInput, AskUserOutput>> = ({
  block,
  input,
  output,
}) => {
  if (block.state === "error") {
    return <ErrorNote>{failureOf(block.output)}</ErrorNote>;
  }

  const questions = input?.questions ?? [];
  if (questions.length === 0) return null;

  const answers = output?.answers ?? [];
  const waiting = block.state === "executing";

  return (
    <div className="flex flex-col gap-2">
      <Trace>
        {questions.map((question, index) => {
          const answer = answers[index];
          const answered = answer !== undefined && hasAnswer(answer);
          const options = question.options ?? [];
          const header = questionMeta(question);

          return (
            <Fragment key={index}>
              <TraceLine status={waiting ? "running" : undefined}>
                <TraceTitle>{question.question}</TraceTitle>
                {header ? <TraceDescription>{header}</TraceDescription> : null}
              </TraceLine>

              {options.map((option, optionIndex) => (
                <OptionLine
                  key={optionIndex}
                  label={option.label}
                  description={option.description ?? null}
                  chosen={answer?.selected.includes(option.label) ?? false}
                  answered={answered}
                />
              ))}

              {answer?.custom ? (
                <OptionLine
                  label={answer.custom}
                  description="custom"
                  chosen
                  answered
                />
              ) : null}
            </Fragment>
          );
        })}
      </Trace>

      {waiting ? <EmptyNote>Waiting for an answer…</EmptyNote> : null}
      {output?.skipped ? (
        <EmptyNote>Skipped without an answer.</EmptyNote>
      ) : null}
    </div>
  );
};

export const renderer = defineRenderer<AskUserInput, AskUserOutput>({
  icon: MessageCircleQuestion,
  title: "Asked a question",
  consequence: "ask",
  verb: "Ask",
  executingTitle: "Asking a question",
  collapsed: true,
  inputSchema: askUserSchema.input,
  outputSchema: askUserSchema.output,
  Summary,
  Detail,
});

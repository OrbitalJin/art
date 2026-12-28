import { useState } from "react";
import { Check, ChevronLeft, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  isMultiSelect,
  questionMeta,
  selectLimit,
} from "@/lib/ai/tools/ask-user";
import { cn } from "@/lib/utils";
import {
  CardBody,
  CardHeader,
  CardShell,
} from "@/components/chat/messages/tools/shared";
import {
  useQuestionStore,
  type AskUserAnswer,
  type AskUserQuestion,
  type QuestionStatus,
} from "@/lib/store/use-question-store";

interface Props {
  toolCallId: string;
  questions: AskUserQuestion[];
  status: QuestionStatus;
  requestedAt?: number;
  variant?: "inline" | "rail";
}

/** One answer: the label, its explanation inline, and a check once chosen. */
const OptionRow: React.FC<{
  label: string;
  description?: string;
  selected: boolean;
  quota?: string;
  quotaFull?: boolean;
  blocked?: boolean;
  disabled: boolean;
  onSelect: () => void;
}> = ({
  label,
  description,
  selected,
  quota,
  quotaFull,
  blocked,
  disabled,
  onSelect,
}) => (
  <button
    type="button"
    role="option"
    aria-selected={selected}
    disabled={disabled || blocked}
    onClick={onSelect}
    className={cn(
      "flex h-[26px] w-full items-center gap-2 rounded-md px-1.5 text-left",
      "outline-none transition-colors",
      "hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/50",
      "disabled:pointer-events-none disabled:opacity-40",
    )}
  >
    <span
      className={cn(
        "shrink-0 text-xs",
        selected ? "font-medium text-foreground" : "text-content-secondary",
      )}
    >
      {label}
    </span>
    {description ? (
      <span className="min-w-0 truncate text-2xs text-content-secondary">
        {description}
      </span>
    ) : null}
    <span className="ml-auto flex shrink-0 items-center gap-1.5">
      {quota ? (
        <span
          className={cn(
            "font-mono text-2xs",
            quotaFull ? "font-semibold text-primary" : "text-content-secondary",
          )}
        >
          {quota}
        </span>
      ) : null}
      <Check
        strokeWidth={2}
        className={cn("size-3", selected ? "text-foreground" : "invisible")}
      />
    </span>
  </button>
);

const QuestionBody: React.FC<{
  question: AskUserQuestion;
  selected: string[];
  custom: string;
  disabled: boolean;
  showActions: boolean;
  canSubmit: boolean;
  showNext: boolean;
  onSubmit: () => void;
  onSkip: () => void;
  onNext: () => void;
  onToggle: (label: string) => void;
  onCustomChange: (value: string) => void;
}> = ({
  question,
  selected,
  custom,
  disabled,
  showActions,
  canSubmit,
  showNext,
  onSubmit,
  onSkip,
  onNext,
  onToggle,
  onCustomChange,
}) => {
  const [typing, setTyping] = useState(Boolean(custom));
  const multi = isMultiSelect(question);
  const cap = selectLimit(question);
  const options = question.options ?? [];
  const hasCustom = custom.trim().length > 0;
  const showQuota = !disabled && multi && cap < options.length;
  const atCap = showQuota && selected.length >= cap;
  const meta = atCap
    ? [question.header, `${selected.length} selected · deselect one to swap`]
        .filter(Boolean)
        .join(" · ")
    : questionMeta(question);

  return (
    <div className="flex flex-col pt-1.5 pb-2">
      {meta ? (
        <p className="px-2.5 pb-1 text-3xs text-content-secondary">{meta}</p>
      ) : null}

      {options.length > 0 ? (
        <div
          role="listbox"
          aria-multiselectable={multi}
          aria-label={question.question}
          className="flex flex-col px-1"
        >
          {options.map((option) => {
            const isSelected = selected.includes(option.label);

            return (
              <OptionRow
                key={option.label}
                label={option.label}
                description={option.description}
                selected={isSelected}
                quota={
                  showQuota && isSelected
                    ? `${selected.length} / ${cap}`
                    : undefined
                }
                quotaFull={atCap}
                blocked={atCap && !isSelected}
                disabled={disabled}
                onSelect={() => onToggle(option.label)}
              />
            );
          })}
        </div>
      ) : null}

      <div className="px-1">
        {typing ? (
          <div className="flex items-center gap-1.5 px-1.5">
            <Input
              autoFocus
              value={custom}
              disabled={disabled}
              onChange={(event) => onCustomChange(event.target.value)}
              placeholder={
                options.length > 0 ? "Type your own answer…" : "Your answer…"
              }
              aria-label={`Custom answer: ${question.question}`}
              className="h-7 min-w-0 flex-1 rounded-md bg-transparent px-1.5 text-xs"
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey && canSubmit) {
                  event.preventDefault();
                  if (showActions) onSubmit();
                  else onNext();
                }
              }}
            />
            <Button
              size="icon"
              variant="ghost"
              aria-label="Clear custom answer"
              onClick={() => onCustomChange("")}
              className="size-6 shrink-0 text-content-secondary"
            >
              <X />
            </Button>
          </div>
        ) : (
          <button
            type="button"
            disabled={disabled}
            onClick={() => setTyping(true)}
            className={cn(
              "flex h-[26px] w-full items-center rounded-md px-1.5 text-left",
              "text-xs text-content-secondary outline-none transition-colors",
              "hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/50",
              "disabled:pointer-events-none",
            )}
          >
            <span className="truncate">
              {hasCustom ? custom : "Type your own…"}
            </span>
          </button>
        )}
      </div>

      {showActions || showNext ? (
        <div className="mt-1 flex items-center gap-1.5 px-2.5">
          {showActions && !disabled ? (
            <Button
              size="sm"
              variant="ghost"
              onClick={onSkip}
              className="h-6 rounded-md px-2 text-xs text-content-secondary hover:bg-accent hover:text-accent-foreground"
            >
              Skip
            </Button>
          ) : null}
          <Button
            size="sm"
            disabled={!canSubmit}
            onClick={showNext ? onNext : onSubmit}
            className="ml-auto h-6 rounded-md px-2.5 text-xs"
          >
            {showNext ? "Next" : "Submit"}
          </Button>
        </div>
      ) : null}
    </div>
  );
};

export const AskUserCard: React.FC<Props> = ({
  toolCallId,
  questions,
  status,
  requestedAt,
  variant = "inline",
}) => {
  const answer = useQuestionStore((state) => state.answer);
  const skip = useQuestionStore((state) => state.skip);

  const [prevToolCallId, setPrevToolCallId] = useState(toolCallId);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selected, setSelected] = useState<Record<number, string[]>>({});
  const [custom, setCustom] = useState<Record<number, string>>({});
  // A question is a row you open, not a wall of options.
  const [expanded, setExpanded] = useState(false);

  if (prevToolCallId !== toolCallId) {
    setPrevToolCallId(toolCallId);
    setCurrentIndex(0);
    setSelected({});
    setCustom({});
    setExpanded(false);
  }

  const isPending = status === "pending";
  const total = questions.length;
  const activeIndex = Math.min(currentIndex, Math.max(total - 1, 0));
  const activeQuestion = questions[activeIndex];
  const isLast = activeIndex === total - 1;

  const toggle = (index: number, label: string, question: AskUserQuestion) => {
    if (!isPending) return;
    const cap = selectLimit(question);
    const multi = isMultiSelect(question);
    setSelected((prev) => {
      const current = prev[index] ?? [];
      if (!multi) return { ...prev, [index]: [label] };
      if (current.includes(label)) {
        return {
          ...prev,
          [index]: current.filter((entry) => entry !== label),
        };
      }
      if (current.length >= cap) return prev;
      return { ...prev, [index]: [...current, label] };
    });
  };

  const handleSubmit = () => {
    const answers: AskUserAnswer[] = questions.map((question, index) => ({
      question: question.question,
      selected: selected[index] ?? [],
      custom: custom[index]?.trim() || undefined,
    }));
    answer(toolCallId, answers);
  };

  const canAdvance =
    (selected[activeIndex]?.length ?? 0) > 0 ||
    Boolean(custom[activeIndex]?.trim());

  if (!activeQuestion) return null;

  const time = requestedAt
    ? new Date(requestedAt).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;

  const inline = variant === "inline";

  return (
    <CardShell
      role="group"
      aria-label="Question from the assistant"
      className={cn(
        !inline && "-mx-1.5 my-0 overflow-visible rounded-md border-0 bg-transparent",
      )}
    >
      <CardHeader
        className={!inline ? "px-1.5" : undefined}
        open={expanded}
        onToggle={() => setExpanded((value) => !value)}
        title={activeQuestion.question}
        titleClassName={isPending ? undefined : "text-content-secondary"}
        meta={
          <>
            {total > 1 ? (
              <span>
                {activeIndex + 1} / {total}
              </span>
            ) : null}
            {time ? <span className="text-3xs">{time}</span> : null}
          </>
        }
        action={
          inline && isPending && !expanded ? (
            <span className="shrink-0 text-2xs font-medium text-foreground">
              Answer
            </span>
          ) : null
        }
      />

      {expanded ? (
        <>
          {currentIndex > 0 ? (
            <button
              type="button"
              onClick={() => setCurrentIndex(Math.max(activeIndex - 1, 0))}
              className="ml-2 flex items-center gap-1 rounded-md px-1 text-2xs text-content-secondary outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              <ChevronLeft className="size-3" />
              Previous
            </button>
          ) : null}

          <CardBody className="px-0 py-0">
            <QuestionBody
              key={activeIndex}
              question={activeQuestion}
              selected={selected[activeIndex] ?? []}
              custom={custom[activeIndex] ?? ""}
              disabled={!isPending}
              showActions={isPending && isLast}
              canSubmit={canAdvance}
              showNext={isPending && !isLast}
              onSubmit={handleSubmit}
              onSkip={() => skip(toolCallId)}
              onNext={() =>
                setCurrentIndex(Math.min(activeIndex + 1, total - 1))
              }
              onToggle={(label) => toggle(activeIndex, label, activeQuestion)}
              onCustomChange={(value) =>
                setCustom((prev) => ({ ...prev, [activeIndex]: value }))
              }
            />
          </CardBody>
        </>
      ) : null}
    </CardShell>
  );
};

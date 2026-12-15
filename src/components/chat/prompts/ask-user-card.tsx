import { useState } from "react";
import {
  ChevronDown,
  ChevronLeft,
  Circle,
  CircleCheck,
  CornerDownLeft,
  Square,
  SquareCheck,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  isMultiSelect,
  questionMeta,
  selectLimit,
} from "@/lib/ai/tools/ask-user";
import { cn } from "@/lib/utils";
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

const OptionRow: React.FC<{
  label: string;
  description?: string;
  selected: boolean;
  multi: boolean;
  quota?: string;
  quotaFull?: boolean;
  blocked?: boolean;
  disabled: boolean;
  onSelect: () => void;
}> = ({
  label,
  description,
  selected,
  multi,
  quota,
  quotaFull,
  blocked,
  disabled,
  onSelect,
}) => {
  const Glyph = selected
    ? multi
      ? SquareCheck
      : CircleCheck
    : multi
      ? Square
      : Circle;

  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      disabled={disabled || blocked}
      onClick={onSelect}
      className={cn(
        "flex min-h-10 w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left",
        "outline-none transition-colors",
        "hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/50",
        "disabled:pointer-events-none",
        selected && "bg-accent",
        blocked && "opacity-40",
      )}
    >
      <Glyph
        className={cn(
          "size-3.5 shrink-0",
          selected ? "text-primary" : "text-muted-foreground/40",
        )}
      />
      <span className="flex min-w-0 flex-col gap-0.5">
        <span
          className={cn(
            "text-xs text-foreground/80",
            selected && "font-medium text-foreground",
          )}
        >
          {label}
        </span>
        {description ? (
          <span className="text-2xs leading-snug text-muted-foreground/55">
            {description}
          </span>
        ) : null}
      </span>
      {quota ? (
        <span
          className={cn(
            "ml-auto shrink-0 font-mono text-2xs",
            quotaFull
              ? "font-semibold text-primary"
              : "text-muted-foreground/40",
          )}
        >
          {quota}
        </span>
      ) : null}
    </button>
  );
};

const QuestionBody: React.FC<{
  question: AskUserQuestion;
  selected: string[];
  custom: string;
  disabled: boolean;
  showActions: boolean;
  canSubmit: boolean;
  onSubmit: () => void;
  onSkip: () => void;
  onNext: () => void;
  onToggle: (label: string) => void;
  onCustomChange: (value: string) => void;
  nextSlot?: React.ReactNode;
}> = ({
  question,
  selected,
  custom,
  disabled,
  showActions,
  canSubmit,
  onSubmit,
  onSkip,
  onNext,
  onToggle,
  onCustomChange,
  nextSlot,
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
    <div className="flex flex-col gap-1.5 pt-1.5 pb-2.5">
      {meta ? (
        <p className="px-2.5 text-2xs text-muted-foreground/50">{meta}</p>
      ) : null}

      {options.length > 0 ? (
        <div
          role="listbox"
          aria-multiselectable={multi}
          aria-label={question.question}
          className="flex flex-col gap-1 px-1"
        >
          {options.map((option) => {
            const isSelected = selected.includes(option.label);

            return (
              <OptionRow
                key={option.label}
                label={option.label}
                description={option.description}
                selected={isSelected}
                multi={multi}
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

      <div className="flex items-center gap-1.5 px-2.5">
        {typing ? (
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            <Input
              autoFocus
              value={custom}
              disabled={disabled}
              onChange={(event) => onCustomChange(event.target.value)}
              placeholder={
                options.length > 0 ? "Type your own answer…" : "Your answer…"
              }
              aria-label={`Custom answer: ${question.question}`}
              className="h-8 min-w-0 flex-1 rounded-md border-border/50 bg-transparent px-2.5 text-xs"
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
              className="size-7 shrink-0 text-muted-foreground/50 hover:text-foreground"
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
              "flex min-h-9 min-w-0 flex-1 items-center gap-2.5 rounded-md px-2 text-left",
              "text-xs text-muted-foreground/60 outline-none transition-colors",
              "hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50",
              "disabled:pointer-events-none",
            )}
          >
            <CornerDownLeft className="size-3.5 shrink-0 text-muted-foreground/40" />
            <span className="truncate">
              {hasCustom ? custom : "Type your own…"}
            </span>
          </button>
        )}
        {nextSlot}
      </div>

      {showActions ? (
        <div className="flex items-center gap-1.5 px-2.5 pt-1">
          {disabled ? null : (
            <Button
              size="sm"
              variant="ghost"
              onClick={onSkip}
              className="h-6 rounded-md px-2 text-xs text-muted-foreground hover:text-foreground"
            >
              Skip
            </Button>
          )}
          <div className="ml-auto flex shrink-0 items-center gap-1.5">
            <Button
              size="sm"
              variant="ghost"
              disabled={!canSubmit}
              onClick={onSubmit}
              className="h-6 rounded-md px-2.5 text-xs"
            >
              Submit
            </Button>
          </div>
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
  // A question is a row you open, not a wall of options. The prompt waits in
  // the rail and the thread until you click it.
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

  const headerClassName = cn(
    "flex w-full items-center gap-2 text-left transition-colors outline-none",
    "hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/50",
    variant === "inline" ? "px-2.5" : "px-1.5",
    expanded ? "pt-2 pb-1" : "h-8",
  );

  return (
    <div
      role="group"
      aria-label="Question from the assistant"
      className={cn(
        "overflow-hidden rounded-md",
        // Inline in the thread this is still a card; in the rail the section is
        // the only surface, so the card drops its border and fill.
        variant === "inline" && "my-1.5 border border-border/60 bg-muted/15",
        variant === "inline" && isPending && "border-primary/25",
        variant === "rail" && "-mx-1.5",
      )}
    >
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
          className={headerClassName}
        >
          {variant === "inline" ? (
            <span
              aria-hidden
              className={cn(
                "size-1.5 shrink-0 rounded-full",
                isPending
                  ? "animate-pulse bg-primary ring-[3px] ring-primary/15 motion-reduce:animate-none"
                  : "bg-muted-foreground/40",
              )}
            />
          ) : null}
          <span
            className={cn(
              "min-w-0 flex-1 text-left text-xs leading-snug",
              isPending
                ? "font-medium text-foreground/90"
                : "text-foreground/70",
              !expanded && "truncate",
            )}
          >
            {activeQuestion.question}
          </span>
          {total > 1 ? (
            <span className="shrink-0 font-mono text-2xs text-muted-foreground/50">
              {activeIndex + 1} / {total}
            </span>
          ) : null}
          {time ? (
            <span className="shrink-0 font-mono text-3xs text-muted-foreground/50">
              {time}
            </span>
          ) : null}
          <ChevronDown
            strokeWidth={2}
            className={cn(
              "size-3.5 shrink-0 text-muted-foreground/40 transition-transform",
              !expanded && "-rotate-90",
            )}
          />
        </button>
      </div>

      {expanded ? (
        <>
          {currentIndex > 0 ? (
            <button
              type="button"
              onClick={() => setCurrentIndex(Math.max(activeIndex - 1, 0))}
              className="ml-2 flex items-center gap-1 text-2xs text-muted-foreground/50 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              <ChevronLeft className="size-3" />
              Previous
            </button>
          ) : null}

          <QuestionBody
            key={activeIndex}
            question={activeQuestion}
            selected={selected[activeIndex] ?? []}
            custom={custom[activeIndex] ?? ""}
            disabled={!isPending}
            showActions={isPending && isLast}
            canSubmit={canAdvance}
            onSubmit={handleSubmit}
            onSkip={() => skip(toolCallId)}
            onNext={() =>
              setCurrentIndex(Math.min(activeIndex + 1, total - 1))
            }
            onToggle={(label) => toggle(activeIndex, label, activeQuestion)}
            onCustomChange={(value) =>
              setCustom((prev) => ({ ...prev, [activeIndex]: value }))
            }
            nextSlot={
              isPending && !isLast ? (
                <Button
                  size="sm"
                  disabled={!canAdvance}
                  onClick={() =>
                    setCurrentIndex(Math.min(activeIndex + 1, total - 1))
                  }
                  className="h-8 shrink-0 rounded-md px-2.5 text-xs"
                >
                  Next
                </Button>
              ) : undefined
            }
          />
        </>
      ) : null}
    </div>
  );
};

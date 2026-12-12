import { useState } from "react";
import { Check, ChevronLeft, ChevronRight, Circle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { usePlanStore } from "@/lib/store/use-plan-store";
import { ToolApprovalCard } from "@/components/chat/composer/agent/tool-approval-card";
import { AskUserCard } from "@/components/chat/composer/agent/ask-user-card";
import { RailSection } from "./section";
import { usePendingPrompts, type Pending } from "./use-pending-prompts";

const PagerButton: React.FC<{
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
}> = ({ label, disabled, onClick, children }) => (
  <Button
    size="icon"
    variant="ghost"
    aria-label={label}
    disabled={disabled}
    onClick={onClick}
    className="size-5 rounded-full text-muted-foreground hover:text-foreground"
  >
    {children}
  </Button>
);

const Pager: React.FC<{
  noun: string;
  index: number;
  total: number;
  onPrev: () => void;
  onNext: () => void;
}> = ({ noun, index, total, onPrev, onNext }) => (
  <div className="flex items-center gap-0.5 rounded-full bg-muted/40 p-0.5">
    <PagerButton
      label={`Previous ${noun}`}
      disabled={index === 0}
      onClick={onPrev}
    >
      <ChevronLeft size={12} aria-hidden />
    </PagerButton>
    <span
      aria-live="polite"
      className="min-w-8 text-center text-[11px] font-medium tabular-nums text-muted-foreground/70"
    >
      {index + 1} / {total}
    </span>
    <PagerButton
      label={`Next ${noun}`}
      disabled={index === total - 1}
      onClick={onNext}
    >
      <ChevronRight size={12} aria-hidden />
    </PagerButton>
  </div>
);

const PendingQueue: React.FC<{ items: Pending[] }> = ({ items }) => {
  const [index, setIndex] = useState(0);
  const active = Math.min(index, items.length - 1);
  const item = items[active];

  const trailing =
    items.length > 1 ? (
      <Pager
        noun={item.kind}
        index={active}
        total={items.length}
        onPrev={() => setIndex(active - 1)}
        onNext={() => setIndex(active + 1)}
      />
    ) : undefined;

  if (!item) return null;

  if (item.kind === "approval") {
    return (
      <ToolApprovalCard
        key={item.id}
        variant="embedded"
        toolCallId={item.id}
        toolName={item.approval.toolName}
        input={item.approval.input}
        status={item.approval.status}
        trailing={trailing}
      />
    );
  }

  return (
    <AskUserCard
      key={item.id}
      variant="embedded"
      toolCallId={item.id}
      questions={item.question.questions}
      status={item.question.status}
      trailing={trailing}
    />
  );
};

export const NeedsYouSection: React.FC<{ sessionId: string }> = ({
  sessionId,
}) => {
  const items = usePendingPrompts(sessionId);

  if (items.length === 0) return null;

  return (
    <RailSection
      label="Needs you"
      count={items.length}
      className="bg-amber-500/[0.04]"
    >
      <PendingQueue key={sessionId} items={items} />
    </RailSection>
  );
};

const stepGlyph = (status: "pending" | "in_progress" | "completed") => {
  if (status === "completed") {
    return <Check strokeWidth={2.5} className="size-3 text-emerald-500/80" />;
  }
  if (status === "in_progress") {
    return <Circle strokeWidth={2} className="size-2.5 text-primary" />;
  }
  return (
    <Circle
      strokeWidth={1.5}
      className="size-2.5 text-muted-foreground/30"
    />
  );
};

export const PlanSection: React.FC<{ sessionId: string }> = ({
  sessionId,
}) => {
  const plan = usePlanStore((state) => state.bySession[sessionId]);

  if (!plan || plan.steps.length === 0) return null;

  const total = plan.steps.length;
  const completed = plan.steps.filter(
    (step) => step.status === "completed",
  ).length;

  const stepClassName = (status: string) =>
    cn(
      "flex items-start gap-2 rounded-r px-1.5 py-1 text-[11.5px] leading-snug",
      status === "completed" && "text-muted-foreground/60",
      status === "in_progress" &&
        "bg-accent/30 text-foreground shadow-[inset_2px_0_0_var(--primary)]",
      status === "pending" && "text-foreground/70",
    );

  return (
    <RailSection label="Plan" count={`${completed} of ${total}`}>
      <ol className="flex flex-col">
        {plan.steps.map((step) => (
          <li key={step.id} className={stepClassName(step.status)}>
            <span className="mt-[3px] flex size-3 shrink-0 items-center justify-center">
              {stepGlyph(step.status)}
            </span>
            <span className="min-w-0">{step.content}</span>
          </li>
        ))}
      </ol>
    </RailSection>
  );
};

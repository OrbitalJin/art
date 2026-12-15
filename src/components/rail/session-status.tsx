import { Check, Circle } from "lucide-react";
import { cn } from "@/lib/utils";
import { usePlanStore } from "@/lib/store/use-plan-store";
import { ApprovalCard } from "@/components/chat/prompts/approval-card";
import { AskUserCard } from "@/components/chat/prompts/ask-user-card";
import { RailSection } from "./section";
import { usePendingPrompts } from "./use-pending-prompts";

export const NeedsYouSection: React.FC<{ sessionId: string }> = ({
  sessionId,
}) => {
  const items = usePendingPrompts(sessionId);

  if (items.length === 0) return null;

  return (
    <RailSection label="Needs you" count={items.length} led="ochre" collapsible>
      <div className="flex flex-col">
        {items.map((item, index) => (
          <div
            key={item.id}
            className={cn(index > 0 && "border-t border-border/55")}
          >
            {item.kind === "approval" ? (
              <ApprovalCard
                variant="rail"
                toolCallId={item.id}
                sessionId={item.approval.sessionId}
                approvalId={item.approval.approvalId}
                toolName={item.approval.toolName}
                input={item.approval.input}
                status={item.approval.status}
                requestedAt={item.approval.requestedAt}
              />
            ) : (
              <AskUserCard
                variant="rail"
                toolCallId={item.id}
                questions={item.question.questions}
                status={item.question.status}
                requestedAt={item.question.requestedAt}
              />
            )}
          </div>
        ))}
      </div>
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
    <Circle strokeWidth={1.5} className="size-2.5 text-muted-foreground/30" />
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
      "flex items-start gap-2 rounded-r px-1.5 py-[5px] text-xs leading-[1.35]",
      status === "completed" && "text-muted-foreground/60",
      status === "in_progress" && "font-medium text-foreground",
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

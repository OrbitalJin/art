import { Check, Circle, Route, Shield } from "lucide-react";
import { cn } from "@/lib/utils";
import { usePlanStore } from "@/lib/store/use-plan-store";
import { ApprovalCard } from "@/components/chat/prompts/approval-card";
import { AskUserCard } from "@/components/chat/prompts/ask-user-card";
import { InspectorSection } from "./panel";
import { EmptyNote } from "./rail-rows";
import { usePendingPrompts } from "./use-pending-prompts";

export const NeedsYouSection: React.FC<{ sessionId: string }> = ({
  sessionId,
}) => {
  const items = usePendingPrompts(sessionId);

  return (
    <InspectorSection
      icon={Shield}
      label="Needs you"
      summary={items.length}
    >
      {items.length === 0 ? (
        <EmptyNote>Nothing waiting on you.</EmptyNote>
      ) : (
        <div className="flex flex-col gap-1.5">
          {items.map((item) => (
            <div key={item.id} className="min-w-0">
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
      )}
    </InspectorSection>
  );
};

const stepGlyph = (status: "pending" | "in_progress" | "completed") => {
  if (status === "completed") {
    return <Check strokeWidth={2.5} className="size-3 text-emerald-500" />;
  }
  if (status === "in_progress") {
    return <Circle strokeWidth={2} className="size-3 text-primary" />;
  }
  return (
    <Circle strokeWidth={1.5} className="size-3 text-muted-foreground" />
  );
};

export const PlanSection: React.FC<{ sessionId: string }> = ({
  sessionId,
}) => {
  const plan = usePlanStore((state) => state.bySession[sessionId]);

  if (!plan || plan.steps.length === 0) {
    return (
      <InspectorSection icon={Route} label="Plan" summary="none">
        <EmptyNote>No plan yet.</EmptyNote>
      </InspectorSection>
    );
  }

  const total = plan.steps.length;
  const completed = plan.steps.filter(
    (step) => step.status === "completed",
  ).length;

  const stepClassName = (status: string) =>
    cn(
      "flex items-start gap-2 rounded-md px-1.5 py-[5px] text-[11px] leading-[1.4]",
      status === "completed" && "text-muted-foreground",
      status === "in_progress" && "bg-accent text-foreground",
      status === "pending" && "text-muted-foreground",
    );

  return (
    <InspectorSection
      icon={Route}
      label="Plan"
      summary={`${completed} of ${total}`}
    >
      <ol className="flex flex-col gap-1">
        {plan.steps.map((step) => (
          <li key={step.id} className={stepClassName(step.status)}>
            <span className="mt-[2px] flex size-3 shrink-0 items-center justify-center">
              {stepGlyph(step.status)}
            </span>
            <span className="min-w-0">{step.content}</span>
          </li>
        ))}
      </ol>
    </InspectorSection>
  );
};

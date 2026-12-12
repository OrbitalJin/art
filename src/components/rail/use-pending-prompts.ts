import { useMemo } from "react";
import {
  useApprovalStore,
  type PendingApproval,
} from "@/lib/store/use-approval-store";
import {
  useQuestionStore,
  type PendingQuestion,
} from "@/lib/store/use-question-store";

export type Pending = { id: string; requestedAt: number } & (
  | { kind: "approval"; approval: PendingApproval }
  | { kind: "question"; question: PendingQuestion }
);

/** Approvals and questions waiting on the user, oldest first. */
export const usePendingPrompts = (sessionId: string | undefined): Pending[] => {
  const approvals = useApprovalStore((state) => state.pending);
  const questions = useQuestionStore((state) => state.pending);

  return useMemo(() => {
    if (!sessionId) return [];

    const items: Pending[] = [
      ...Object.entries(approvals)
        .filter(
          ([, entry]) =>
            entry.status === "pending" && entry.sessionId === sessionId,
        )
        .map(([id, approval]) => ({
          id,
          requestedAt: approval.requestedAt,
          kind: "approval" as const,
          approval,
        })),
      ...Object.entries(questions)
        .filter(
          ([, entry]) =>
            entry.status === "pending" && entry.sessionId === sessionId,
        )
        .map(([id, question]) => ({
          id,
          requestedAt: question.requestedAt,
          kind: "question" as const,
          question,
        })),
    ];

    return items.sort((a, b) => a.requestedAt - b.requestedAt);
  }, [approvals, questions, sessionId]);
};

export const usePendingCount = (sessionId: string | undefined): number =>
  usePendingPrompts(sessionId).length;

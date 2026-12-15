import { useMemo } from "react";
import { useApprovalStore } from "@/lib/store/use-approval-store";
import { useQuestionStore } from "@/lib/store/use-question-store";
import { useSessionIndex } from "@/lib/store/session/index-store";

export const useSessionAttention = (sessionId?: string | null): boolean => {
  const hasApproval = useApprovalStore(
    (state) =>
      !!sessionId &&
      Object.values(state.pending).some(
        (entry) => entry.status === "pending" && entry.sessionId === sessionId,
      ),
  );
  const hasQuestion = useQuestionStore(
    (state) =>
      !!sessionId &&
      Object.values(state.pending).some(
        (entry) => entry.status === "pending" && entry.sessionId === sessionId,
      ),
  );
  // Survives a reload before the session's chat has been opened.
  const hasSavedApproval = useSessionIndex(
    (state) =>
      !!sessionId &&
      !!state.sessions.find((entry) => entry.id === sessionId)?.pendingApproval,
  );
  return hasApproval || hasQuestion || hasSavedApproval;
};

export const useAttentionOwners = (excludeId?: string | null): string[] => {
  const approvals = useApprovalStore((state) => state.pending);
  const questions = useQuestionStore((state) => state.pending);
  const sessions = useSessionIndex((state) => state.sessions);

  return useMemo(() => {
    const latest = new Map<string, number>();
    const consider = (sessionId: string, requestedAt: number) => {
      if (sessionId === excludeId) return;
      latest.set(sessionId, Math.max(latest.get(sessionId) ?? 0, requestedAt));
    };

    for (const entry of Object.values(approvals)) {
      if (entry.status === "pending") consider(entry.sessionId, entry.requestedAt);
    }
    for (const entry of Object.values(questions)) {
      if (entry.status === "pending") consider(entry.sessionId, entry.requestedAt);
    }
    for (const meta of sessions) {
      if (meta.pendingApproval) consider(meta.id, meta.updatedAt);
    }

    return [...latest.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([sessionId]) => sessionId);
  }, [approvals, questions, sessions, excludeId]);
};
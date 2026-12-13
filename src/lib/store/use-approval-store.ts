import { create } from "zustand";
import { PendingRequestQueue } from "@/lib/store/pending-request-queue";

export type ApprovalStatus = "pending" | "approved" | "rejected";

export interface PendingApproval {
  status: ApprovalStatus;
  toolName: string;
  input: unknown;
  sessionId: string;
  requestedAt: number;
}

interface RequestApprovalArgs {
  toolCallId: string;
  toolName: string;
  input: unknown;
  sessionId: string;
  abortSignal?: AbortSignal;
}

interface ApprovalState {
  pending: Record<string, PendingApproval>;
  requestApproval: (args: RequestApprovalArgs) => Promise<boolean>;
  resolve: (toolCallId: string, approved: boolean) => void;
  clear: (sessionId?: string) => void;
}

const queue = new PendingRequestQueue<boolean>();

export const useApprovalStore = create<ApprovalState>()((set, get) => {
  const setStatus = (toolCallId: string, status: ApprovalStatus) =>
    set((state) => {
      const current = state.pending[toolCallId];
      if (!current) return state;
      return {
        pending: { ...state.pending, [toolCallId]: { ...current, status } },
      };
    });

  return {
    pending: {},

    requestApproval: ({ toolCallId, toolName, input, sessionId, abortSignal }) => {
      if (abortSignal?.aborted) return Promise.resolve(false);

      set((state) => ({
        pending: {
          ...state.pending,
          [toolCallId]: {
            status: "pending",
            toolName,
            input,
            sessionId,
            requestedAt: Date.now(),
          },
        },
      }));

      return queue.wait(toolCallId, {
        abortSignal,
        onAbort: () => setStatus(toolCallId, "rejected"),
        abortValue: false,
      });
    },

    resolve: (toolCallId, approved) => {
      const current = get().pending[toolCallId];
      if (!current || current.status !== "pending") return;
      setStatus(toolCallId, approved ? "approved" : "rejected");
      queue.settle(toolCallId, approved);
    },

    clear: (sessionId) => {
      for (const [toolCallId, entry] of Object.entries(get().pending)) {
        if (sessionId && entry.sessionId !== sessionId) continue;
        queue.cancel(toolCallId, false);
      }
      set((state) => ({
        pending: sessionId
          ? Object.fromEntries(
              Object.entries(state.pending).filter(
                ([, entry]) => entry.sessionId !== sessionId,
              ),
            )
          : {},
      }));
    },
  };
});

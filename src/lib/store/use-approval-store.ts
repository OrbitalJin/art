import { create } from "zustand";

export type ApprovalStatus = "pending" | "approved" | "rejected";

export interface PendingApproval {
  status: "pending";
  toolName: string;
  input: unknown;
  sessionId: string;
  requestedAt: number;
  /** The SDK approval id, passed to `addToolApprovalResponse`. */
  approvalId: string;
}

export interface ApprovalRequest {
  toolCallId: string;
  approvalId: string;
  toolName: string;
  input: unknown;
  sessionId: string;
}

interface ApprovalState {
  /**
   * Pending requests mirrored from live chat messages, keyed by tool call id.
   * The messages own the truth; this exists so the rail and attention hooks can
   * see every session without subscribing to each chat.
   */
  pending: Record<string, PendingApproval>;
  sync: (sessionId: string, requests: ApprovalRequest[]) => void;
  clear: (sessionId?: string) => void;
}

export const useApprovalStore = create<ApprovalState>()((set) => ({
  pending: {},

  sync: (sessionId, requests) =>
    set((state) => {
      const pending = Object.fromEntries(
        Object.entries(state.pending).filter(
          ([, entry]) => entry.sessionId !== sessionId,
        ),
      );
      const now = Date.now();

      for (const request of requests) {
        pending[request.toolCallId] = {
          status: "pending",
          toolName: request.toolName,
          input: request.input,
          sessionId,
          requestedAt:
            state.pending[request.toolCallId]?.requestedAt ?? now,
          approvalId: request.approvalId,
        };
      }

      return { pending };
    }),

  clear: (sessionId) =>
    set((state) => ({
      pending: sessionId
        ? Object.fromEntries(
            Object.entries(state.pending).filter(
              ([, entry]) => entry.sessionId !== sessionId,
            ),
          )
        : {},
    })),
}));

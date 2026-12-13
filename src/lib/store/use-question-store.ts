import { create } from "zustand";
import { PendingRequestQueue } from "@/lib/store/pending-request-queue";

export interface AskUserOption {
  label: string;
  description?: string;
}

export interface AskUserQuestion {
  header: string;
  question: string;
  options?: AskUserOption[];
  multiple?: boolean;
}

export interface AskUserAnswer {
  question: string;
  selected: string[];
  custom?: string;
}

export type QuestionStatus = "pending" | "answered" | "skipped";

export interface PendingQuestion {
  status: QuestionStatus;
  questions: AskUserQuestion[];
  sessionId: string;
  requestedAt: number;
}

interface RequestAnswersArgs {
  toolCallId: string;
  questions: AskUserQuestion[];
  sessionId: string;
  abortSignal?: AbortSignal;
}

interface QuestionState {
  pending: Record<string, PendingQuestion>;
  requestAnswers: (
    args: RequestAnswersArgs,
  ) => Promise<AskUserAnswer[] | null>;
  answer: (toolCallId: string, answers: AskUserAnswer[]) => void;
  skip: (toolCallId: string) => void;
  clear: (sessionId?: string) => void;
}

const queue = new PendingRequestQueue<AskUserAnswer[] | null>();

export const useQuestionStore = create<QuestionState>()((set, get) => {
  const setStatus = (toolCallId: string, status: QuestionStatus) =>
    set((state) => {
      const current = state.pending[toolCallId];
      if (!current) return state;
      return {
        pending: { ...state.pending, [toolCallId]: { ...current, status } },
      };
    });

  return {
    pending: {},

    requestAnswers: ({ toolCallId, questions, sessionId, abortSignal }) => {
      if (abortSignal?.aborted) return Promise.resolve(null);

      set((state) => ({
        pending: {
          ...state.pending,
          [toolCallId]: {
            status: "pending",
            questions,
            sessionId,
            requestedAt: Date.now(),
          },
        },
      }));

      return queue.wait(toolCallId, {
        abortSignal,
        onAbort: () => setStatus(toolCallId, "skipped"),
        abortValue: null,
      });
    },

    answer: (toolCallId, answers) => {
      setStatus(toolCallId, "answered");
      queue.settle(toolCallId, answers);
    },

    skip: (toolCallId) => {
      setStatus(toolCallId, "skipped");
      queue.settle(toolCallId, null);
    },

    clear: (sessionId) => {
      for (const [toolCallId, entry] of Object.entries(get().pending)) {
        if (sessionId && entry.sessionId !== sessionId) continue;
        queue.cancel(toolCallId, null);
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

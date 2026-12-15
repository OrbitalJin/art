import { useCallback, useMemo } from "react";
import type { ToolCallBlock } from "@/lib/store/session/types";
import { useSessionIndex } from "@/lib/store/session/index-store";
import { useChatRuntimeStore } from "@/lib/store/use-chat-runtime-store";

export interface ChatStreamValues {
  streamingSessionId: string | null;
  streamingMessageId: string | null;
  isSending: boolean;
  /** The live turn is a quick answer. */
  quick: boolean;
  toolCalls: ToolCallBlock[];
  abortStream: (sessionId?: string) => void;
}

const EMPTY_TOOL_CALLS: ToolCallBlock[] = [];

export const useChatStream = (sessionId?: string): ChatStreamValues => {
  const activeId = useSessionIndex((state) => state.activeId);
  const id = sessionId ?? activeId ?? null;
  const run = useChatRuntimeStore((state) => (id ? state.runs[id] : undefined));

  const abortStream = useCallback(
    (target?: string) => {
      const session = target ?? id;
      if (session) useChatRuntimeStore.getState().abort(session);
    },
    [id],
  );

  return useMemo(
    () => ({
      streamingSessionId: run ? id : null,
      streamingMessageId: run?.messageId ?? null,
      isSending: !!run,
      quick: run?.quick ?? false,
      toolCalls: run?.toolCalls ?? EMPTY_TOOL_CALLS,
      abortStream,
    }),
    [run, id, abortStream],
  );
};

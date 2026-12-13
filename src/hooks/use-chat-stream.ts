import { useCallback, useMemo } from "react";
import type { ToolCallBlock } from "@/lib/store/session/types";
import { useSessionIndex } from "@/lib/store/session/index-store";
import { useStreamStore } from "@/lib/store/use-stream-store";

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

  const streamingId = useStreamStore((state) =>
    id && state.streams[id] ? id : null,
  );

  const streamingMessageId = useStreamStore((state) =>
    id ? (state.streams[id]?.messageId ?? null) : null,
  );

  const toolCalls =
    useStreamStore((state) =>
      id ? state.streams[id]?.snapshot.toolCalls : undefined,
    ) ?? EMPTY_TOOL_CALLS;

  const quick = useStreamStore((state) =>
    id ? (state.streams[id]?.quick ?? false) : false,
  );

  const abortStream = useCallback(
    (target?: string) => {
      const session = target ?? id;
      if (session) useStreamStore.getState().abort(session);
    },
    [id],
  );

  return useMemo(
    () => ({
      streamingSessionId: streamingId,
      streamingMessageId,
      isSending: !!streamingId,
      quick,
      toolCalls,
      abortStream,
    }),
    [streamingId, streamingMessageId, quick, toolCalls, abortStream],
  );
};
import { useMemo } from "react";
import { modelById } from "@/lib/ai/models";
import { useSession } from "@/lib/store/session/data-store";
import type { Message, SessionMeta } from "@/lib/store/session/types";

export interface ContextUsage {
  input: number;
  output: number;
  total: number;
  context: number;
  limit: number;
  pct: number;
}

const getUsage = (messages: Message[]) => {
  let input = 0;
  let output = 0;

  for (const message of messages) {
    input += message.tokenUsage?.input ?? 0;
    output += message.tokenUsage?.output ?? 0;
  }

  // Context is the size of the last completed assistant turn. Turns with no
  // usage (aborted or errored) are skipped so they don't read as 0%.
  let context = 0;
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (message.role !== "assistant") continue;

    const used =
      (message.tokenUsage?.input ?? 0) + (message.tokenUsage?.output ?? 0);
    if (used > 0) {
      context = used;
      break;
    }
  }

  return { input, output, total: input + output, context };
};

export const useContextUsage = (
  session: SessionMeta | undefined,
): ContextUsage => {
  const data = useSession(session?.id ?? null);

  return useMemo(() => {
    const usage = getUsage(data?.messages ?? []);
    const limit = session ? modelById(session.modelId).context : 0;
    const pct = limit > 0 ? Math.min((usage.context / limit) * 100, 100) : 0;
    return { ...usage, limit, pct };
  }, [data, session]);
};

export const formatTokens = (value: number): string =>
  value.toLocaleString("en-US");

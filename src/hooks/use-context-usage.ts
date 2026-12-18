import { useMemo } from "react";
import { modelContextLimit } from "@/lib/ai/model-display";
import { useModelCatalog } from "@/lib/store/use-model-catalog-store";
import { useSession } from "@/lib/store/session/data-store";
import type { SessionMeta } from "@/lib/store/session/types";
import { usageOf, type ChatUIMessage } from "@/lib/ai/chat/message-adapter";

export interface ContextUsage {
  input: number;
  output: number;
  total: number;
  context: number;
  limit: number;
  pct: number;
}

const getUsage = (messages: ChatUIMessage[]) => {
  let input = 0;
  let output = 0;

  for (const message of messages) {
    const usage = usageOf(message);
    input += usage.input;
    output += usage.output;
  }

  // Context is the size of the last completed assistant turn. Turns with no
  // usage (aborted or errored) are skipped so they don't read as 0%.
  let context = 0;
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (message.role !== "assistant") continue;

    const usage = usageOf(message);
    const used = usage.input + usage.output;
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
  const catalogModels = useModelCatalog();

  return useMemo(() => {
    const usage = getUsage(data?.messages ?? []);
    const limit = session
      ? modelContextLimit(session.modelId, catalogModels)
      : 0;
    const pct = limit > 0 ? Math.min((usage.context / limit) * 100, 100) : 0;
    return { ...usage, limit, pct };
  }, [data, session, catalogModels]);
};

export const formatTokens = (value: number): string =>
  value.toLocaleString("en-US");

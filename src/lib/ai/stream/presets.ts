import type { SessionMeta } from "@/lib/store/session/types";
import type { MemoryTurn } from "@/lib/memory/prompt";
import { turnMemory } from "@/lib/memory/prompt";
import { system, type Profiles } from "../prompts/system";
import { toolsFor } from "../tools/tools";
import { DONE_TOOL_NAME } from "../tools/done";
import { approvalPolicy } from "../tools/policy";
import { isStepCount, hasToolCall } from "ai";
import { adaptiveStopCondition, BACKSTOP_STEPS } from "./stop-conditions";

export interface RequestContext {
  session: SessionMeta;
  profiles: Profiles;
  /** Whether a search key resolved for this turn. */
  web: boolean;
  /** The snapshot the user's send computed; absent on legacy turns. */
  memory?: MemoryTurn;
}

export const presetFor = async (ctx: RequestContext, quick: boolean) => {
  const { session } = ctx;
  const tools = await toolsFor(session, quick, ctx.web, ctx.memory);
  const memory = turnMemory(ctx.memory, {
    accessMode: session.accessMode,
    quick,
  });

  if (!quick) {
    return {
      instructions: system({
        ...ctx,
        memory,
        acts: true,
        accessMode: session.accessMode,
      }),
      tools,
      toolApproval: approvalPolicy(tools, session.accessMode),
      stopWhen: [
        hasToolCall(DONE_TOOL_NAME),
        adaptiveStopCondition(),
        isStepCount(BACKSTOP_STEPS),
      ],
    };
  }

  return {
    instructions: system({
      ...ctx,
      memory,
      acts: false,
      quick: true,
      persona: session.persona,
    }),
    tools,
    stopWhen: isStepCount(3),
  };
};

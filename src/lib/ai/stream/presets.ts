import type { SessionMeta } from "@/lib/store/session/types";
import { sessionActs } from "@/lib/store/session/scope";
import { system, type Profiles } from "../prompts/system";
import { toolsFor } from "../tools/tools";
import { DONE_TOOL_NAME } from "../tools/done";
import { stepCountIs, hasToolCall } from "ai";
import { adaptiveStopCondition, BACKSTOP_STEPS } from "./stop-conditions";

export interface RequestContext {
  session: SessionMeta;
  profiles: Profiles;
}

export const presetFor = async (ctx: RequestContext) => {
  const { session } = ctx;
  const tools = await toolsFor(session);
  const acts = sessionActs(session);

  if (acts) {
    return {
      system: system({
        ...ctx,
        acts: true,
        accessMode: session.accessMode,
      }),
      tools,
      stopWhen: [
        hasToolCall(DONE_TOOL_NAME),
        adaptiveStopCondition(),
        stepCountIs(BACKSTOP_STEPS),
      ],
    };
  }

  return {
    system: system({ ...ctx, acts: false, persona: session.persona }),
    tools,
    stopWhen: stepCountIs(5),
  };
};

import type { SessionMeta } from "@/lib/store/session/types";
import { system, type Profiles } from "../prompts/system";
import { toolsFor } from "../tools/tools";
import { DONE_TOOL_NAME } from "../tools/done";
import { stepCountIs, hasToolCall } from "ai";
import { adaptiveStopCondition, BACKSTOP_STEPS } from "./stop-conditions";

export interface RequestContext {
  session: SessionMeta;
  profiles: Profiles;
  /** Whether a search key resolved for this turn. */
  web: boolean;
}

export const presetFor = async (ctx: RequestContext, quick: boolean) => {
  const { session } = ctx;
  const tools = await toolsFor(session, quick, ctx.web);

  if (!quick) {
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
    system: system({
      ...ctx,
      acts: false,
      quick: true,
      persona: session.persona,
    }),
    tools,
    stopWhen: stepCountIs(3),
  };
};

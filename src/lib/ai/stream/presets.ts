import type { SessionMeta } from "@/lib/store/session/types";
import { system, type Profiles } from "../prompts/system";
import { liveMemoryPermissions, toolsFor } from "../tools/tools";
import { DONE_TOOL_NAME } from "../tools/done";
import { approvalPolicy } from "../tools/policy";
import { isStepCount, hasToolCall } from "ai";
import { adaptiveStopCondition, BACKSTOP_STEPS } from "./stop-conditions";

export interface RequestContext {
  session: SessionMeta;
  profiles: Profiles;
  /** Whether a search key resolved for this turn. */
  web: boolean;
  /** Explicit one-off quick turn (`?`), which drops memory capture. */
  explicitQuick?: boolean;
}

export const presetFor = async (ctx: RequestContext, quick: boolean) => {
  const { session } = ctx;
  const explicitQuick = ctx.explicitQuick === true;
  const tools = await toolsFor(session, quick, ctx.web, explicitQuick);
  const permissions = liveMemoryPermissions(session, explicitQuick);
  const memory = permissions.enabled ? { writes: permissions.writes } : undefined;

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

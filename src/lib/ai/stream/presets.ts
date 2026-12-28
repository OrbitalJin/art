import type { SessionMeta } from "@/lib/store/session/types";
import { sessionActs } from "@/lib/store/session/scope";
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
}

export const presetFor = async (ctx: RequestContext) => {
  const { session } = ctx;
  const tools = await toolsFor(session, ctx.web);
  const permissions = liveMemoryPermissions(session);
  const memory = permissions.enabled ? { writes: permissions.writes } : undefined;
  const acts = sessionActs(session) && session.accessMode !== "readonly";

  return {
    instructions: system({
      ...ctx,
      memory,
      acts,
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
};

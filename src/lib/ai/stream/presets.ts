import type { AccessMode, SessionMeta } from "@/lib/store/session/types";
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
  /** Read-only side chats override access for this turn only. */
  accessModeOverride?: AccessMode;
  /** Optional cap on steps for this turn; defaults to the backstop. */
  maxSteps?: number;
}

export const presetFor = async (ctx: RequestContext) => {
  const { session } = ctx;
  const accessMode = ctx.accessModeOverride ?? session.accessMode;
  const tools = await toolsFor(session, ctx.web, ctx.accessModeOverride);
  const permissions = liveMemoryPermissions(session, ctx.accessModeOverride);
  const memory = permissions.enabled ? { writes: permissions.writes } : undefined;
  const acts = sessionActs(session) && accessMode !== "readonly";

  return {
    instructions: system({
      ...ctx,
      memory,
      acts,
      accessMode,
    }),
    tools,
    toolApproval: approvalPolicy(tools, accessMode),
    stopWhen: [
      hasToolCall(DONE_TOOL_NAME),
      adaptiveStopCondition(),
      isStepCount(ctx.maxSteps ?? BACKSTOP_STEPS),
    ],
  };
};

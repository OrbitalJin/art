import { ToolLoopAgent, type ToolSet } from "ai";
import { presetFor } from "@/lib/ai/stream/presets";
import { useSessionIndex } from "@/lib/store/session/index-store";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import type { AccessMode, SessionMeta } from "@/lib/store/session/types";
import { CHAT_TOOLS } from "./chat-tools";
import { gatewayModel } from "./agent-model";
import { turnOptionsSchema } from "./transport";

export interface SessionAgentOptions {
  /** Override the session's access mode for this agent's turns only. */
  accessMode?: AccessMode;
  /** Optional per-turn step cap; defaults to the shared backstop. */
  maxSteps?: number;
}

export const createSessionAgent = (
  sessionId: string,
  meta: SessionMeta,
  options?: SessionAgentOptions,
) => {
  const model = gatewayModel(meta.modelId);

  return new ToolLoopAgent({
    model,
    // Erase the concrete map: prepareCall supplies the per-turn tools, and a
    // broad set lets the SDK convert any tool part in the history.
    tools: CHAT_TOOLS as ToolSet,
    callOptionsSchema: turnOptionsSchema,
    prepareCall: async ({ options: _options, ...rest }) => {
      void _options;
      const session = useSessionIndex.getState().getMeta(sessionId) ?? meta;
      const { userProfile, agentProfile, keys } = useSettingsStore.getState();
      const web = Boolean(keys?.exa?.trim());
      const turnModel = gatewayModel(session.modelId, keys?.gateway ?? "");

      return {
        ...rest,
        model: turnModel,
        ...(await presetFor({
          session,
          profiles: { user: userProfile, agent: agentProfile },
          web,
          accessModeOverride: options?.accessMode,
          maxSteps: options?.maxSteps,
        })),
      };
    },
  });
};

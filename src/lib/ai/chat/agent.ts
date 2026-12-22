import { createGateway, ToolLoopAgent, type ToolSet } from "ai";
import { gatewayModelIdFor } from "@/lib/ai/models";
import { presetFor } from "@/lib/ai/stream/presets";
import { nativeFetch } from "@/lib/native-fetch";
import { useSessionIndex } from "@/lib/store/session/index-store";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import type { SessionMeta } from "@/lib/store/session/types";
import { CHAT_TOOLS } from "./chat-tools";
import { turnOptionsSchema } from "./transport";

export const createSessionAgent = (
  sessionId: string,
  meta: SessionMeta,
) => {
  const apiKey = useSettingsStore.getState().keys?.gateway ?? "";
  const model = createGateway({ apiKey, fetch: nativeFetch })(
    gatewayModelIdFor(meta.modelId),
  );

  return new ToolLoopAgent({
    model,
    // Erase the concrete map: prepareCall supplies the per-turn tools, and a
    // broad set lets the SDK convert any tool part in the history.
    tools: CHAT_TOOLS as ToolSet,
    callOptionsSchema: turnOptionsSchema,
    prepareCall: async ({ options, ...rest }) => {
      const session = useSessionIndex.getState().getMeta(sessionId) ?? meta;
      const { userProfile, agentProfile, keys } = useSettingsStore.getState();
      const web = Boolean(keys?.exa?.trim());
      const turnModel = createGateway({
        apiKey: keys?.gateway ?? "",
        fetch: nativeFetch,
      })(gatewayModelIdFor(session.modelId));

      return {
        ...rest,
        model: turnModel,
        ...(await presetFor(
          {
            session,
            profiles: { user: userProfile, agent: agentProfile },
            web,
            explicitQuick: options.explicitQuick,
          },
          options.quick,
        )),
      };
    },
  });
};

import { createGateway, smoothStream, ToolLoopAgent, type ToolSet } from "ai";
import { z } from "zod";
import { modelTypeById } from "@/lib/ai/models";
import { presetFor } from "@/lib/ai/stream/presets";
import { nativeFetch } from "@/lib/native-fetch";
import { useSessionIndex } from "@/lib/store/session/index-store";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import type { SessionMeta } from "@/lib/store/session/types";
import { CHAT_TOOLS } from "./chat-tools";

/** Per-turn inputs the transport hands to `prepareCall`. */
export const turnOptionsSchema = z.object({
  quick: z.boolean(),
  startedAt: z.number(),
});

export type TurnOptions = z.infer<typeof turnOptionsSchema>;

export const createSessionAgent = (
  sessionId: string,
  meta: SessionMeta,
) => {
  const apiKey = useSettingsStore.getState().keys?.gateway ?? "";
  const model = createGateway({ apiKey, fetch: nativeFetch })(
    modelTypeById(meta.modelId),
  );

  const agent = new ToolLoopAgent({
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
      })(modelTypeById(session.modelId));

      return {
        ...rest,
        model: turnModel,
        ...(await presetFor(
          { session, profiles: { user: userProfile, agent: agentProfile }, web },
          options.quick,
        )),
      };
    },
  });

  // The agent settings type has no transform slot, but the stream call does.
  // Keep the old word-by-word pacing without reaching into the transport.
  const stream = agent.stream.bind(agent);
  const transform = smoothStream({ delayInMs: 5, chunking: "word" });
  agent.stream = ((params) =>
    stream({ ...params, experimental_transform: transform })) as typeof agent.stream;

  return agent;
};

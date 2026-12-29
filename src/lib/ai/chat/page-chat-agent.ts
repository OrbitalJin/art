import { isStepCount, ToolLoopAgent, type ToolSet } from "ai";
import { system } from "@/lib/ai/prompts/system";
import { adaptiveStopCondition } from "@/lib/ai/stream/stop-conditions";
import { searchTools } from "@/lib/ai/tools/exa";
import { journalTools } from "@/lib/ai/tools/journal";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import { gatewayModel } from "./agent-model";
import { turnOptionsSchema } from "./transport";

export const PAGE_CHAT_MAX_STEPS = 3;

/** The read-only tools a page aside may use on a turn. */
export const pageChatTools = (web: boolean): ToolSet => ({
  ...(web ? searchTools() : {}),
  ...journalTools(),
});

/**
 * Every tool a page aside may ever contain, used to validate and convert the
 * transcript. Per-turn execution still uses `pageChatTools(web)`.
 */
export const pageChatBaseTools = (): ToolSet => ({
  ...searchTools(),
  ...journalTools(),
});

/**
 * The read-only journal-page chat agent: a page target never needs a session
 * record, so it builds its own gateway model, tools, and system prompt live.
 */
export const createPageChatAgent = () => {
  const initial = useSettingsStore.getState();

  return new ToolLoopAgent({
    model: gatewayModel(initial.defaultModel),
    // Broad read-only set for history validation/conversion; prepareCall
    // supplies the exact per-turn tools and model.
    tools: pageChatBaseTools() as ToolSet,
    callOptionsSchema: turnOptionsSchema,
    prepareCall: async ({ options: _options, ...rest }) => {
      void _options;
      const settings = useSettingsStore.getState();
      const web = Boolean(settings.keys?.exa?.trim());

      return {
        ...rest,
        model: gatewayModel(settings.defaultModel, settings.keys?.gateway ?? ""),
        instructions: system({
          profiles: {
            user: settings.userProfile,
            agent: settings.agentProfile,
          },
          acts: false,
          accessMode: "readonly",
          web,
        }),
        tools: pageChatTools(web),
        stopWhen: [
          adaptiveStopCondition(),
          isStepCount(PAGE_CHAT_MAX_STEPS),
        ],
      };
    },
  });
};

import { createGateway } from "ai";
import { gatewayModelIdFor, type ModelId } from "@/lib/ai/models";
import { nativeFetch } from "@/lib/native-fetch";
import { useSettingsStore } from "@/lib/store/use-settings-store";

/**
 * One gateway-backed model for a turn. The key and model id are read live by
 * callers so a settings change never replays a stale model.
 */
export const gatewayModel = (modelId: ModelId, apiKey?: string) => {
  const key = apiKey ?? useSettingsStore.getState().keys?.gateway ?? "";
  return createGateway({ apiKey: key, fetch: nativeFetch })(
    gatewayModelIdFor(modelId),
  );
};

import { useEffect } from "react";
import { create } from "zustand";
import {
  fetchGatewayModels,
  type GatewayModel,
} from "@/lib/ai/gateway-catalog";

const CATALOG_TTL_MS = 60 * 60 * 1000;

export type CatalogStatus = "idle" | "loading" | "ready" | "error";

interface ModelCatalogState {
  models: GatewayModel[];
  status: CatalogStatus;
  error: string | null;
  fetchedAt: number | null;
  load: (options?: { force?: boolean }) => Promise<void>;
}

let inFlight: Promise<void> | null = null;

const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : "Couldn't load models.";

export const useModelCatalogStore = create<ModelCatalogState>()((set, get) => ({
  models: [],
  status: "idle",
  error: null,
  fetchedAt: null,

  load: (options) => {
    const { status, fetchedAt } = get();
    const fresh =
      status === "ready" &&
      fetchedAt !== null &&
      Date.now() - fetchedAt < CATALOG_TTL_MS;
    if (!options?.force && fresh) return Promise.resolve();
    if (inFlight) return inFlight;

    set({ status: "loading", error: null });

    inFlight = (async () => {
      try {
        const models = await fetchGatewayModels();
        set({ models, status: "ready", error: null, fetchedAt: Date.now() });
      } catch (error) {
        set({ status: "error", error: messageOf(error) });
      } finally {
        inFlight = null;
      }
    })();

    return inFlight;
  },
}));

/**
 * Catalog models for display surfaces. The first mounted consumer kicks off
 * the one shared fetch, so sessions using a gateway slug still resolve their
 * name, context limit, and pricing without opening the picker.
 */
export const useModelCatalog = (): GatewayModel[] => {
  const models = useModelCatalogStore((state) => state.models);
  const status = useModelCatalogStore((state) => state.status);

  useEffect(() => {
    if (status === "idle") void useModelCatalogStore.getState().load();
  }, [status]);

  return models;
};

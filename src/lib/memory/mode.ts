import type { AccessMode } from "@/lib/store/session/types";
import type { MemoryMode } from "./types";

export interface MemoryPermissions {
  /** Global and session memory are both on. */
  enabled: boolean;
  /** Include the MEMORY section in the system prompt. */
  prompt: boolean;
  /** Expose memory search/read tools. */
  reads: boolean;
  /** Expose memory save/update/forget tools. */
  writes: boolean;
  /** Status a new capture gets before sensitivity is applied. */
  captureStatus: "active" | "pending";
}

/**
 * The single permission matrix. Prompt assembly, tool assembly, and the UI all
 * read this instead of re-deriving the rules. Sensitivity can still downgrade an
 * `auto` capture to pending inside the lifecycle.
 */
export const memoryPermissions = (input: {
  mode: MemoryMode;
  sessionEnabled?: boolean;
  accessMode?: AccessMode;
  quick?: boolean;
}): MemoryPermissions => {
  const captureStatus = input.mode === "ask" ? "pending" : "active";
  const sessionEnabled = input.sessionEnabled ?? true;

  if (input.mode === "off" || !sessionEnabled) {
    return {
      enabled: false,
      prompt: false,
      reads: false,
      writes: false,
      captureStatus,
    };
  }

  return {
    enabled: true,
    prompt: true,
    reads: true,
    writes: input.accessMode !== "readonly" && input.quick !== true,
    captureStatus,
  };
};

/** Whether memory is on for a session: globally and for that session. */
export const memoryOn = (
  mode: MemoryMode,
  sessionEnabled?: boolean,
): boolean => mode !== "off" && (sessionEnabled ?? true);

export const memoryToolNames: {
  read: ReadonlySet<string>;
  write: ReadonlySet<string>;
} = {
  read: new Set([
    "shard_search",
    "shard_read",
    // Retired names stay permitted so a pending legacy approval can finish.
    "memory_search",
    "memory_read",
  ]),
  write: new Set([
    "shard_save",
    "shard_update",
    "shard_forget",
    "memory_save",
    "memory_update",
    "memory_forget",
  ]),
};

/** Whether a tool may run under the current memory permissions. */
export const toolAllowedByMemory = (
  toolName: string,
  permissions: MemoryPermissions,
): boolean => {
  if (memoryToolNames.read.has(toolName)) return permissions.reads;
  if (memoryToolNames.write.has(toolName)) return permissions.writes;
  return true;
};

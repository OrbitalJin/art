import type { ToolSet } from "ai";
import type { AccessMode } from "@/lib/store/session/types";
import { isMutating } from "./define";

/**
 * Read-only sessions drop write tools entirely so the model never sees them;
 * the other modes keep the full set.
 */
export const applyPolicy = (tools: ToolSet, mode: AccessMode): ToolSet => {
  if (mode !== "readonly") return tools;

  const reads: ToolSet = {};
  for (const [name, entry] of Object.entries(tools)) {
    if (!isMutating(entry)) reads[name] = entry;
  }
  return reads;
};

/**
 * The per-turn approval map. Confirm mode gates every mutating tool; the other
 * modes either omit writes (read-only) or run them freely (autonomous).
 */
export const approvalPolicy = (
  tools: ToolSet,
  mode: AccessMode,
): Record<string, "user-approval"> | undefined => {
  if (mode !== "confirm") return undefined;

  const approvals: Record<string, "user-approval"> = {};
  for (const [name, entry] of Object.entries(tools)) {
    if (isMutating(entry)) approvals[name] = "user-approval";
  }

  return Object.keys(approvals).length ? approvals : undefined;
};

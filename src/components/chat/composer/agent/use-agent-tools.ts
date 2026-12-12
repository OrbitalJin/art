import { useCallback, useMemo } from "react";
import { toast } from "sonner";
import { useSessionIndex } from "@/lib/store/session/index-store";
import { recordScopeEvent } from "@/lib/store/session/commands";
import { DONE_TOOL_NAME } from "@/lib/ai/tools/done";
import { TOOL_GROUPS } from "@/lib/ai/tool-groups";
import { grantFolder, makeRoot, selectDirectory } from "@/lib/fs";
import {
  accessModeRule,
  type SessionMeta,
  type ToolCallBlock,
} from "@/lib/store/session/types";

export const useAgentTools = (
  session: SessionMeta | undefined,
  toolCalls: ToolCallBlock[],
) => {
  const addFolder = useSessionIndex((state) => state.addFolder);
  const removeFolder = useSessionIndex((state) => state.removeFolder);
  const setGroup = useSessionIndex((state) => state.setGroup);
  const disableAllGroups = useSessionIndex((state) => state.disableAllGroups);

  const onAddFolder = useCallback(async () => {
    if (!session) return;

    const path = await selectDirectory();
    if (!path) {
      toast.warning("No folder was selected.");
      return;
    }

    try {
      await grantFolder(path);
    } catch (error) {
      toast.error(`Cannot connect folder: ${String(error)}`);
      return;
    }

    const root = await makeRoot(path, session.folders ?? []);
    addFolder(session.id, root);
    recordScopeEvent(session.id, {
      kind: "folder",
      title: `${root.name} added to scope`,
      detail: accessModeRule(session.accessMode),
    });
  }, [session, addFolder]);

  const onRemoveFolder = useCallback(
    (folderId: string) => {
      if (!session) return;
      const folder = session.folders?.find((root) => root.id === folderId);
      removeFolder(session.id, folderId);
      if (folder) {
        recordScopeEvent(session.id, {
          kind: "folder",
          title: `${folder.name} removed from scope`,
        });
      }
    },
    [session, removeFolder],
  );

  const onToggle = useCallback(
    (key: string, value: boolean) => {
      if (!session) return;
      const group = TOOL_GROUPS.find((entry) => entry.key === key);
      setGroup(session.id, key, value);
      if (group) {
        recordScopeEvent(session.id, {
          kind: "tool",
          title: `${group.label} turned ${value ? "on" : "off"}`,
          detail:
            key === "files" && value
              ? accessModeRule(session.accessMode)
              : undefined,
        });
      }
    },
    [session, setGroup],
  );

  const onRevokeAll = useCallback(() => {
    if (!session) return;
    disableAllGroups(session.id);
    recordScopeEvent(session.id, {
      kind: "tool",
      title: "All tools turned off",
      detail: accessModeRule(session.accessMode),
    });
  }, [session, disableAllGroups]);

  const running = useMemo(
    () =>
      toolCalls.filter(
        (call) => call.state === "executing" && call.toolName !== DONE_TOOL_NAME,
      ).length,
    [toolCalls],
  );

  return { running, onAddFolder, onRemoveFolder, onToggle, onRevokeAll };
};

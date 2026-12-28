import { useState } from "react";
import { Check, GitBranch } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { cn, formatDateAsAgo } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  SidebarMenu,
  SidebarRowFrame,
  SidebarRowTrailing,
  SidebarTitleInput,
} from "@/components/ui/sidebar-row";
import {
  sidebarMenuDeleteClassName,
  sidebarMenuItemClassName,
  useSidebarMenu,
} from "@/components/ui/sidebar-row-state";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { generateSessionTitle } from "@/lib/ai/generate-session-title";
import { useSessionIndex } from "@/lib/store/session/index-store";
import {
  branchSession,
  deleteSession,
  toggleSessionSettled,
} from "@/lib/store/session/commands";
import { useIsStreaming } from "@/lib/store/use-chat-runtime-store";
import { useSessionAttention } from "@/hooks/use-session-attention";
import { exportSessionFile } from "@/lib/transfer/session";
import type { SessionMeta } from "@/lib/store/session/types";

interface Props {
  item: SessionMeta;
  active: boolean;
  onSwitch?: () => void;
}

/**
 * Every row carries the same 6px marker column so titles line up down the
 * list: emerald while it runs, ochre when it wants you, a quiet dot otherwise.
 */
const StatusMark: React.FC<{ streaming: boolean; attention: boolean }> = ({
  streaming,
  attention,
}) => {
  if (streaming) {
    return (
      <span
        aria-hidden
        className="size-1.5 shrink-0 animate-pulse rounded-full bg-emerald-500 motion-reduce:animate-none"
      />
    );
  }
  if (attention) {
    return (
      <span
        role="status"
        aria-label="Needs your attention"
        className="size-1.5 shrink-0 rounded-full bg-amber-500 ring-[3px] ring-amber-500/15"
      />
    );
  }
  return (
    <span
      aria-hidden
      className="size-1.5 shrink-0 rounded-full bg-muted-foreground/25"
    />
  );
};

const BranchLink: React.FC<{
  parentTitle?: string;
  onOpen: () => void;
}> = ({ parentTitle, onOpen }) => {
  const label = parentTitle
    ? `Branched from ${parentTitle}`
    : "Original session no longer exists";

  const handleClick = (event: React.MouseEvent) => {
    event.stopPropagation();
    onOpen();
  };

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            type="button"
            aria-label={label}
            onClick={handleClick}
            className={cn(
              "shrink-0 cursor-pointer rounded-sm text-content-secondary outline-none",
              "transition-colors duration-150 hover:text-foreground",
              "focus-visible:ring-2 focus-visible:ring-ring/50",
            )}
          />
        }
      >
        <GitBranch strokeWidth={1.75} className="size-3" />
      </TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  );
};

const SettleButton: React.FC<{ item: SessionMeta }> = ({ item }) => {
  const settled = Boolean(item.settledAt);

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label={settled ? "Reopen session" : "Settle session"}
            aria-pressed={settled}
            onClick={() => toggleSessionSettled(item.id)}
            className={cn(
              "size-6 shrink-0 rounded-md transition-opacity duration-150",
              "hover:bg-accent hover:text-accent-foreground",
              "focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring/50",
              settled
                ? "text-foreground opacity-100"
                : "text-content-secondary opacity-0 group-hover:opacity-100 group-focus-within:opacity-100",
            )}
          />
        }
      >
        <Check strokeWidth={2} className="size-3.5" />
      </TooltipTrigger>
      <TooltipContent side="top">
        {settled ? "Reopen session" : "Settle session"}
      </TooltipContent>
    </Tooltip>
  );
};

const SessionMenu: React.FC<{
  item: SessionMeta;
  onRename: () => void;
  menu: ReturnType<typeof useSidebarMenu>;
}> = ({ item, onRename, menu }) => {
  const togglePinned = useSessionIndex((state) => state.togglePinned);
  const toggleArchived = useSessionIndex((state) => state.toggleArchived);
  const needsAttention = useSessionAttention(item.id);
  const navigate = useNavigate();

  const handleBranch = async () => {
    const success = await branchSession(item.id);
    if (success) {
      toast.success("Session branched successfully");
    } else {
      toast.error("Failed to branch session");
    }
  };

  const handleDelete = async () => {
    menu.setConfirmOpen(false);
    if (item.id === useSessionIndex.getState().activeId) {
      navigate(`/session`, { replace: true });
    }
    await deleteSession(item.id);
    toast.success("Session deleted successfully.");
  };

  const handleExport = async () => {
    try {
      await exportSessionFile(item.id);
    } catch (error) {
      toast.error("Session export failed", {
        description:
          error instanceof Error ? error.message : "Could not write the file.",
      });
    }
  };

  return (
    <>
      <SidebarMenu
        label="Session options"
        open={menu.open}
        onOpenChange={menu.handleOpenChange}
      >
        {!item.archived && !item.settledAt && (
          <>
            <DropdownMenuGroup>
              <DropdownMenuItem
                className={sidebarMenuItemClassName}
                onClick={() => togglePinned(item.id)}
              >
                {item.pinned ? "Unpin" : "Pin"}
              </DropdownMenuItem>
              <DropdownMenuItem
                className={sidebarMenuItemClassName}
                onClick={onRename}
              >
                Rename
              </DropdownMenuItem>
            </DropdownMenuGroup>

            <DropdownMenuSeparator />

            <DropdownMenuGroup>
              <DropdownMenuItem
                className={sidebarMenuItemClassName}
                onClick={() => void generateSessionTitle(item.id)}
              >
                Regenerate title
              </DropdownMenuItem>
            </DropdownMenuGroup>

            <DropdownMenuSeparator />
          </>
        )}

        <DropdownMenuGroup>
          {!item.archived && (item.settledAt || !needsAttention) && (
            <DropdownMenuItem
              className={sidebarMenuItemClassName}
              onClick={() => toggleSessionSettled(item.id)}
            >
              {item.settledAt ? "Reopen" : "Settle"}
            </DropdownMenuItem>
          )}
          <DropdownMenuItem
            className={sidebarMenuItemClassName}
            onClick={handleBranch}
          >
            Branch
          </DropdownMenuItem>
          <DropdownMenuItem
            className={sidebarMenuItemClassName}
            onClick={() => void handleExport()}
          >
            Export
          </DropdownMenuItem>
          <DropdownMenuItem
            className={sidebarMenuItemClassName}
            onClick={() => toggleArchived(item.id)}
          >
            {item.archived ? "Unarchive" : "Archive"}
          </DropdownMenuItem>
        </DropdownMenuGroup>

        <DropdownMenuSeparator />

        <DropdownMenuItem
          className={sidebarMenuDeleteClassName}
          onClick={menu.selectDelete}
        >
          Delete
        </DropdownMenuItem>
      </SidebarMenu>

      <ConfirmDialog
        open={menu.confirmOpen}
        onOpenChange={menu.setConfirmOpen}
        title="Delete this session?"
        description={
          <>
            <span className="font-medium text-foreground">“{item.title}”</span>{" "}
            will be permanently deleted. This can't be undone.
          </>
        }
        confirmLabel="Delete"
        onConfirm={handleDelete}
      />
    </>
  );
};

export const SessionListItem: React.FC<Props> = ({
  item,
  active,
  onSwitch,
}) => {
  const { title, id, branchOf } = item;

  const isTitleGenerating = useSessionIndex((state) =>
    state.titleGeneratingIds.includes(id),
  );
  const updateTitle = useSessionIndex((state) => state.updateTitle);
  const getMeta = useSessionIndex((state) => state.getMeta);
  const navigate = useNavigate();

  const isStreaming = useIsStreaming(id);
  const needsAttention = useSessionAttention(id);

  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(title);
  const [menuOpen, setMenuOpen] = useState(false);
  const menu = useSidebarMenu(setMenuOpen);

  const parentSession = branchOf ? getMeta(branchOf) : undefined;
  const canOpen = !editing && !isTitleGenerating;
  const showMenu = !editing && !isTitleGenerating && !isStreaming;
  const canSettle =
    !editing &&
    !isTitleGenerating &&
    !item.archived &&
    (Boolean(item.settledAt) || (!isStreaming && !needsAttention));
  const hideTime = showMenu && menuOpen;

  const handleStartEditing = () => {
    setText(title);
    setEditing(true);
  };

  const handleCancel = () => {
    setText(title);
    setEditing(false);
  };

  const handleSubmit = () => {
    const trimmed = text.trim();
    if (trimmed && trimmed !== title) {
      updateTitle(id, trimmed);
    }
    setEditing(false);
  };

  const handleOpen = () => {
    if (!canOpen) return;
    navigate(`/session/${id}`);
    onSwitch?.();
  };

  const titleLabel = isTitleGenerating ? "Generating title…" : title;

  return (
    <SidebarRowFrame
      active={active}
      canOpen={canOpen}
      onOpen={handleOpen}
      className="h-[1.875rem] items-center gap-2 rounded-md px-1.5 text-[0.71875rem]"
    >
      {branchOf && (
        <BranchLink
          parentTitle={parentSession?.title}
          onOpen={() => {
            if (parentSession) navigate(`/session/${parentSession.id}`);
          }}
        />
      )}

      <StatusMark streaming={isStreaming} attention={needsAttention} />

      {editing ? (
        <SidebarTitleInput
          value={text}
          onChange={setText}
          onSubmit={handleSubmit}
          onCancel={handleCancel}
          aria-label="Session title"
          className="-mx-2 text-sm"
        />
      ) : (
        <span
          title={titleLabel}
          className={cn(
            "block min-w-0 flex-1 truncate",
            isStreaming && "shimmer",
            isTitleGenerating && "shimmer text-content-secondary",
          )}
        >
          {titleLabel}
        </span>
      )}

      <SidebarRowTrailing
        timeLabel={formatDateAsAgo(item.updatedAt)}
        active={active}
        swapWithMenu={showMenu}
        hidden={hideTime || Boolean(item.settledAt)}
      >
        {canSettle || showMenu ? (
          <div className="relative col-start-1 row-start-1 flex items-center gap-0.5">
            {canSettle && <SettleButton item={item} />}
            {showMenu && (
              <SessionMenu
                item={item}
                onRename={handleStartEditing}
                menu={menu}
              />
            )}
          </div>
        ) : null}
      </SidebarRowTrailing>
    </SidebarRowFrame>
  );
};

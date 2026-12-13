import { useState } from "react";
import { GitBranch } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { cn, formatDateAsAgo } from "@/lib/utils";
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
import { branchSession, deleteSession } from "@/lib/store/session/commands";
import { useIsStreaming } from "@/lib/store/use-stream-store";
import { useSessionAttention } from "@/hooks/use-session-attention";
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
              "shrink-0 cursor-pointer rounded-sm text-muted-foreground/50 outline-none",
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

const SessionMenu: React.FC<{
  item: SessionMeta;
  onRename: () => void;
  menu: ReturnType<typeof useSidebarMenu>;
}> = ({ item, onRename, menu }) => {
  const togglePinned = useSessionIndex((state) => state.togglePinned);
  const toggleArchived = useSessionIndex((state) => state.toggleArchived);
  const navigate = useNavigate();

  const handleBranch = async () => {
    const success = await branchSession(item.id);
    if (success) {
      toast.success("Session branched successfully");
    } else {
      toast.error("Failed to branch session");
    }
  };

  const handleDelete = () => {
    menu.setConfirmOpen(false);
    if (item.id === useSessionIndex.getState().activeId) {
      navigate(`/session`, { replace: true });
    }
    deleteSession(item.id);
    toast.success("Session deleted successfully.");
  };

  return (
    <>
      <SidebarMenu
        label="Session options"
        open={menu.open}
        onOpenChange={menu.handleOpenChange}
      >
        {!item.archived && (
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
          <DropdownMenuItem
            className={sidebarMenuItemClassName}
            onClick={handleBranch}
          >
            Branch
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
      className="h-[30px] items-center gap-2 rounded-[5px] px-1.5 text-[11.5px]"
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
          className="-mx-1.5 text-[13px]"
        />
      ) : (
        <span
          title={titleLabel}
          className={cn(
            "block min-w-0 flex-1 truncate",
            isStreaming && "shimmer",
            isTitleGenerating && "shimmer text-muted-foreground",
          )}
        >
          {titleLabel}
        </span>
      )}

      <SidebarRowTrailing
        timeLabel={formatDateAsAgo(item.updatedAt)}
        swapWithMenu={showMenu}
        hidden={hideTime}
      >
        {showMenu && (
          <div className="relative col-start-1 row-start-1">
            <SessionMenu item={item} onRename={handleStartEditing} menu={menu} />
          </div>
        )}
      </SidebarRowTrailing>
    </SidebarRowFrame>
  );
};

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { cn, formatDateAsAgo } from "@/lib/utils";
import { Spinner } from "@/components/ui/spinner";
import { overlaySurfaceClassName } from "@/components/ui/overlay";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuPortal,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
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
import { useJournalIndex } from "@/lib/store/journal/index-store";
import { deletePage } from "@/lib/store/journal/commands";
import { WORKSPACES } from "@/lib/store/journal/types";
import { useGeneratePageTitle } from "@/hooks/use-generate-page-title";
import { exportPageFile } from "@/lib/transfer/page";

interface Props {
  id: string;
  title: string;
  pinned?: boolean;
  active: boolean;
  updatedAt: number;
  tags: string[];
  wordCount: number;
}

const formatWords = (count: number) =>
  `${count.toLocaleString()} ${count === 1 ? "word" : "words"}`;

const PageMenu: React.FC<{
  id: string;
  title: string;
  pinned: boolean;
  onRename: () => void;
  onGenerate: () => void;
  menu: ReturnType<typeof useSidebarMenu>;
}> = ({ id, title, pinned, onRename, onGenerate, menu }) => {
  const togglePinned = useJournalIndex((state) => state.togglePinned);
  const toggleArchived = useJournalIndex((state) => state.toggleArchived);
  const changeWorkspace = useJournalIndex((state) => state.changeWorkspace);
  const page = useJournalIndex((state) => state.getPage(id));

  const navigate = useNavigate();

  const handleExport = async () => {
    try {
      await exportPageFile(id);
    } catch (error) {
      toast.error("Page export failed", {
        description:
          error instanceof Error ? error.message : "Could not write the file.",
      });
    }
  };

  const handleDelete = () => {
    menu.setConfirmOpen(false);
    if (id === useJournalIndex.getState().activeId) {
      navigate("/journal", { replace: true });
    }
    deletePage(id);
    toast.success("Page deleted successfully.");
  };

  return (
    <>
      <SidebarMenu
        label="Page options"
        open={menu.open}
        onOpenChange={menu.handleOpenChange}
      >
        {!page?.archived && (
          <>
            <DropdownMenuGroup>
              <DropdownMenuItem
                className={sidebarMenuItemClassName}
                onClick={() => togglePinned(id)}
              >
                {pinned ? "Unpin" : "Pin"}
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
                onClick={onGenerate}
              >
                Generate Title
              </DropdownMenuItem>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger className={sidebarMenuItemClassName}>
                  Move to
                </DropdownMenuSubTrigger>
                <DropdownMenuPortal>
                  <DropdownMenuSubContent className={cn("w-44 rounded-xl p-1 shadow-lg shadow-black/10", overlaySurfaceClassName)}>
                    {WORKSPACES.map(
                      (workspace) =>
                        workspace !== page?.workspace && (
                          <DropdownMenuItem
                            key={workspace}
                            className={sidebarMenuItemClassName}
                            onClick={() => changeWorkspace(id, workspace)}
                          >
                            {workspace.charAt(0).toUpperCase() +
                              workspace.slice(1)}
                          </DropdownMenuItem>
                        ),
                    )}
                  </DropdownMenuSubContent>
                </DropdownMenuPortal>
              </DropdownMenuSub>
            </DropdownMenuGroup>

            <DropdownMenuSeparator />
          </>
        )}

        <DropdownMenuGroup>
          <DropdownMenuItem
            className={sidebarMenuItemClassName}
            onClick={() => void handleExport()}
          >
            Export
          </DropdownMenuItem>
          <DropdownMenuItem
            className={sidebarMenuItemClassName}
            onClick={() => toggleArchived(id)}
          >
            {page?.archived ? "Unarchive" : "Archive"}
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
        title="Delete this page?"
        description={
          <>
            <span className="font-medium text-foreground">“{title}”</span> will
            be permanently deleted. This can't be undone.
          </>
        }
        confirmLabel="Delete"
        onConfirm={handleDelete}
      />
    </>
  );
};

export const PageListItem: React.FC<Props> = ({
  id,
  title,
  pinned,
  active,
  updatedAt,
  tags,
  wordCount,
}) => {
  const updateTitle = useJournalIndex((state) => state.updateTitle);
  const { generating, generateTitle } = useGeneratePageTitle();
  const navigate = useNavigate();

  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(title);
  const [menuOpen, setMenuOpen] = useState(false);
  const menu = useSidebarMenu(setMenuOpen);

  const canOpen = !editing && !generating;
  const showMenu = canOpen;
  const hideTime = showMenu && menuOpen;

  const wordLabel = wordCount === 0 ? "Empty" : formatWords(wordCount);
  const visibleTags = tags.slice(0, 2);
  const hiddenTags = Math.max(0, tags.length - visibleTags.length);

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
    navigate(`/journal/${id}`);
  };

  const titleLabel = generating ? "Generating title…" : title;

  return (
    <SidebarRowFrame
      active={active}
      canOpen={canOpen}
      onOpen={handleOpen}
      className="items-start gap-2.5 rounded-[7px] px-2 py-2 text-xs"
    >
      {generating && (
        <Spinner className="mt-px size-3 shrink-0 text-muted-foreground" />
      )}

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {editing ? (
          <SidebarTitleInput
            value={text}
            onChange={setText}
            onSubmit={handleSubmit}
            onCancel={handleCancel}
            aria-label="Page title"
            className="-ml-1 rounded-[4px] text-xs"
          />
        ) : (
          <span
            title={title}
            className={cn(
              "block min-w-0 truncate font-medium",
              active ? "text-foreground" : "text-foreground/90",
              generating && "shimmer font-normal text-muted-foreground",
            )}
          >
            {titleLabel}
          </span>
        )}

        <span className="flex min-w-0 items-center gap-1 overflow-hidden font-mono text-3xs text-muted-foreground">
          <span className="shrink-0 tabular-nums">{wordLabel}</span>
          {visibleTags.map((tag) => (
            <span
              key={tag}
              className="shrink-0 rounded-[3px] bg-foreground/[0.05] px-1 leading-[0.8125rem] text-muted-foreground"
            >
              @{tag}
            </span>
          ))}
          {hiddenTags > 0 ? (
            <span className="shrink-0 tabular-nums text-muted-foreground">
              +{hiddenTags}
            </span>
          ) : null}
        </span>
      </div>

      <SidebarRowTrailing
        className="mt-0.5"
        timeLabel={formatDateAsAgo(updatedAt)}
        swapWithMenu={showMenu}
        hidden={hideTime}
      >
        {showMenu && (
          <div className="relative col-start-1 row-start-1">
            <PageMenu
              id={id}
              title={title}
              pinned={!!pinned}
              onRename={handleStartEditing}
              onGenerate={() => void generateTitle(id)}
              menu={menu}
            />
          </div>
        )}
      </SidebarRowTrailing>
    </SidebarRowFrame>
  );
};

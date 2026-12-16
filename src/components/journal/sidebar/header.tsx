import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Briefcase,
  Microscope,
  User,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  SidebarHead,
  SidebarSearch,
  SidebarSwitcher,
} from "@/components/ui/sidebar";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { PanelRow } from "@/components/ui/panel-row";
import { cn } from "@/lib/utils";
import { shortcutLabel } from "@/lib/shortcuts";
import { WORKSPACES, type Workspace } from "@/lib/store/journal/types";
import { useJournalIndex } from "@/lib/store/journal/index-store";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";
import { createPage } from "@/lib/store/journal/commands";
import { TagFilterDropdown } from "./page/tag/filter-dropdown";

interface Props {
  onClose?: () => void;
  setQuery: (query: string) => void;
  query: string;
  selectedTags: string[];
  setSelectedTags: React.Dispatch<React.SetStateAction<string[]>>;
}

const WORKSPACE_META: Record<Workspace, { label: string; icon: LucideIcon }> = {
  work: { label: "Work", icon: Briefcase },
  personal: { label: "Personal", icon: User },
  research: { label: "Research", icon: Microscope },
};

export const SidebarHeader: React.FC<Props> = ({
  query,
  selectedTags,
  setSelectedTags,
  setQuery,
  onClose,
}) => {
  const pages = useJournalIndex((state) => state.pages);
  const currentTab = useUIStateStore((state) => state.journalState.workspace);
  const setJournalState = useUIStateStore((state) => state.setJournalState);
  const setIndexWorkspace = useJournalIndex((state) => state.setWorkspace);
  const navigate = useNavigate();

  // The header pick is sticky, but new pages still go to the same workspace,
  // so the index keeps its own copy for the composer and transfer commands.
  const setCurrentTab = (workspace: Workspace) => {
    setJournalState({ workspace });
    setIndexWorkspace(workspace);
  };

  const workspacePages = useMemo(
    () => pages.filter((page) => page.workspace === currentTab),
    [pages, currentTab],
  );

  const tagCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    workspacePages.forEach((page) => {
      page.tags.forEach((tag) => {
        counts[tag] = (counts[tag] || 0) + 1;
      });
    });
    return counts;
  }, [workspacePages]);

  const allTags = useMemo(() => {
    const allTags = workspacePages.flatMap((page) => page.tags);
    return [...new Set(allTags)].sort();
  }, [workspacePages]);

  const workspaceCounts = useMemo(() => {
    const counts = {} as Record<Workspace, number>;
    for (const page of pages) {
      counts[page.workspace] = (counts[page.workspace] ?? 0) + 1;
    }
    return counts;
  }, [pages]);

  const getTagCount = (tag: string) => tagCounts[tag] || 0;

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  };

  const handleCreate = () => {
    const id = createPage(currentTab);
    navigate(`/journal/${id}`);
  };

  const clearTag = (tag: string) => {
    setSelectedTags((prev) => prev.filter((t) => t !== tag));
  };

  const CurrentWorkspaceIcon = WORKSPACE_META[currentTab].icon;

  return (
    <div className="flex flex-col">
      <SidebarHead
        label="Pages"
        title={
          <SidebarSwitcher
            icon={
              <CurrentWorkspaceIcon strokeWidth={1.75} className="size-3" />
            }
            label={WORKSPACE_META[currentTab].label}
            description="Workspace"
          >
            {WORKSPACES.map((workspace) => {
              const { label, icon: Icon } = WORKSPACE_META[workspace];
              const active = workspace === currentTab;

              return (
                <DropdownMenuItem
                  key={workspace}
                  onClick={() => setCurrentTab(workspace)}
                  render={
                    <PanelRow
                      icon={
                        <Icon
                          strokeWidth={1.75}
                          className={cn(
                            "size-4 shrink-0",
                            active && "text-primary",
                          )}
                        />
                      }
                      label={label}
                      active={active}
                      aria-current={active ? "true" : undefined}
                      trailing={
                        <span className="font-mono text-2xs text-muted-foreground/60">
                          {workspaceCounts[workspace] ?? 0}
                        </span>
                      }
                      className="data-[highlighted]:bg-accent data-[highlighted]:text-foreground"
                    />
                  }
                />
              );
            })}
          </SidebarSwitcher>
        }
        onClose={onClose}
      />

      <div className="px-2 pb-2 pt-1.5">
        <SidebarSearch
          value={query}
          onChange={setQuery}
          placeholder="Search pages"
          onAdd={handleCreate}
          addLabel="New page"
          addShortcut={shortcutLabel("newItem")}
        >
          <TagFilterDropdown
            allTags={allTags}
            selectedTags={selectedTags}
            onTagToggle={toggleTag}
            onClearAll={() => setSelectedTags([])}
            getTagCount={getTagCount}
          />
        </SidebarSearch>
      </div>

      {selectedTags.length > 0 && (
        <div className="flex flex-wrap items-center gap-1 border-t border-border/70 px-3 py-2">
          {selectedTags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => clearTag(tag)}
              className={cn(
                "inline-flex items-center gap-1 rounded-[4px] bg-foreground/[0.05] px-1.5 py-0.5",
                "font-mono text-3xs text-foreground/70 ring-1 ring-inset ring-border/40",
                "outline-none transition-colors hover:text-foreground",
                "focus-visible:ring-2 focus-visible:ring-ring/50",
              )}
            >
              @{tag}
              <X className="size-2.5 opacity-60" strokeWidth={1.75} />
            </button>
          ))}
          <button
            type="button"
            onClick={() => setSelectedTags([])}
            className="ml-0.5 text-3xs text-muted-foreground/60 transition-colors hover:text-destructive"
          >
            Clear
          </button>
        </div>
      )}
    </div>
  );
};

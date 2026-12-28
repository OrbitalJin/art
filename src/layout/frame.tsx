import { useEffect, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { useHotkey } from "@tanstack/react-hotkeys";
import {
  ChevronDown,
  Music,
  PanelLeft,
  PanelLeftOpen,
  PanelRight,
  PanelRightOpen,
  Settings,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ShortcutHint } from "@/components/ui/kbd";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Player } from "@/components/interval/player";
import { FeatureSidebar } from "@/components/ui/feature-sidebar";
import { FrameLayoutContext } from "@/layout/frame-context";
import { useMediaQuery } from "@/hooks/use-media-query";
import { WindowControls } from "@/components/layout/window-controls";
import {
  useNavigation,
  type NavigationItem,
} from "@/components/layout/navigation";
import { useIntervalStore } from "@/lib/store/use-interval-store";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";
import {
  ALT_TOKEN,
  MOD_TOKEN,
  SHIFT_TOKEN,
  sectionShortcut,
  shortcutAria,
  shortcutKeys,
  shortcutTokens,
} from "@/lib/shortcuts";

/** Menu shorthand: compact on macOS (⌘1), readable elsewhere (Ctrl+1). */
const shortcutText = (tokens: readonly string[]) => {
  const compact = (token: string) =>
    token === MOD_TOKEN || token === ALT_TOKEN || token === SHIFT_TOKEN;
  return tokens.reduce(
    (text, token, index) => {
      if (index === 0) return token;
      return compact(tokens[index - 1]) && compact(token)
        ? text + token
        : text + "+" + token;
    },
    "",
  );
};

const iconButtonClassName = cn(
  "pointer-events-auto flex size-[1.875rem] shrink-0 items-center justify-center rounded-md",
  "text-content-secondary outline-none transition-colors",
  "hover:bg-accent hover:text-accent-foreground",
  "focus-visible:ring-2 focus-visible:ring-ring/50",
);

const MusicMenu = () => {
  const playing = useIntervalStore((state) => state.playing);

  if (!playing) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <button
            type="button"
            aria-label="Music player"
            title="Music player"
            className={iconButtonClassName}
          />
        }
      >
        <Music strokeWidth={1.75} className="size-3.5 animate-pulse text-primary motion-reduce:animate-none" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side="bottom"
        align="end"
        className="w-auto overflow-visible rounded-2xl border-0 bg-transparent p-0 shadow-none ring-0"
      >
        <Player variant="floating" />
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

interface SectionRowProps {
  item: NavigationItem;
  selected: boolean;
  onSelect: () => void;
}

const SectionRow = ({ item, selected, onSelect }: SectionRowProps) => {
  const Icon = item.activeIcon;

  return (
    <DropdownMenuItem
      onClick={onSelect}
      aria-current={selected ? "page" : undefined}
      className={cn(
        "group/row relative flex h-7 w-full cursor-default items-center gap-2 rounded-md px-2 text-xs outline-hidden select-none",
        "text-foreground transition-colors",
        "focus:bg-accent focus:text-accent-foreground",
        "hover:bg-accent hover:text-accent-foreground",
        selected && "bg-accent text-foreground",
      )}
    >
      <Icon
        strokeWidth={1.75}
        className={cn(
          "size-3 shrink-0",
          selected ? "text-primary" : "text-content-secondary",
        )}
      />
      <span className="flex-1 text-left">{item.label}</span>
      <span className="ml-auto font-mono text-2xs text-content-secondary">
        {shortcutText(sectionShortcut(Number(item.shortcut)).tokens)}
      </span>
    </DropdownMenuItem>
  );
};

const SectionSwitcher = () => {
  const navigate = useNavigate();
  const { items, isSelected } = useNavigation();
  const open = useUIStateStore((state) => state.settingsDialogOpen);
  const setOpen = useUIStateStore((state) => state.setSettingsDialogOpen);
  const updateAvailable = useUIStateStore((state) => state.updateAvailable);
  const [menuOpen, setMenuOpen] = useState(false);

  const current = items.find(isSelected) ?? items[0];
  const CurrentIcon = current?.activeIcon ?? current?.icon;

  return (
    <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
      <DropdownMenuTrigger
        render={
          <button
            type="button"
            aria-label="Switch section"
            title="Switch section"
            className={cn(
              "pointer-events-auto flex h-[1.875rem] shrink-0 items-center gap-1.5 rounded-md px-2",
              "text-[0.71875rem] font-medium text-foreground outline-none transition-colors",
              "hover:bg-accent hover:text-accent-foreground",
              "focus-visible:ring-2 focus-visible:ring-ring/50",
              menuOpen && "bg-accent text-accent-foreground",
            )}
          />
        }
      >
        {CurrentIcon ? (
          <CurrentIcon
            strokeWidth={1.75}
            className="size-3.5 shrink-0 text-primary"
          />
        ) : null}
        <span className="hidden sm:inline">{current?.label}</span>
        <ChevronDown
          strokeWidth={2}
          className={cn(
            "size-3 shrink-0 text-content-secondary transition-transform duration-150",
            menuOpen && "rotate-180",
          )}
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={4}
        className="w-[14.5rem] rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-none"
      >
        <DropdownMenuGroup className="flex flex-col">
          {items.map((item) => (
            <SectionRow
              key={item.base}
              item={item}
              selected={isSelected(item)}
              onSelect={() => navigate(item.href)}
            />
          ))}
          <DropdownMenuSeparator className="my-1 h-px bg-border" />
          <DropdownMenuItem
            onClick={() => setOpen(true)}
            className={cn(
              "group/row relative flex h-7 w-full cursor-default items-center gap-2 rounded-md px-2 text-xs outline-hidden select-none",
              "text-foreground transition-colors",
              "focus:bg-accent focus:text-accent-foreground",
              "hover:bg-accent hover:text-accent-foreground",
              open && "bg-accent text-foreground",
            )}
          >
            <Settings
              strokeWidth={1.75}
              className="size-3 shrink-0 text-content-secondary"
            />
            <span className="flex-1 text-left">Settings</span>
            <span className="ml-auto flex items-center gap-1.5">
              {updateAvailable ? (
                <span
                  aria-label="Update available"
                  className="size-[0.3125rem] shrink-0 rounded-full bg-emerald-500"
                />
              ) : null}
              <span className="font-mono text-2xs text-content-secondary">
                {shortcutText(shortcutTokens("settings"))}
              </span>
            </span>
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

interface TopBarProps {
  /** The page's context, e.g. the open page's title or today's date. */
  title?: ReactNode;
  hasSidebar: boolean;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  hasInspector: boolean;
  inspectorOpen: boolean;
  onToggleInspector: () => void;
}

const TopBar = ({
  title,
  hasSidebar,
  sidebarOpen,
  onToggleSidebar,
  hasInspector,
  inspectorOpen,
  onToggleInspector,
}: TopBarProps) => {
  return (
    <header
      data-tauri-drag-region
      className={cn(
        "flex h-[2.625rem] shrink-0 items-center",
        "gap-1.5 rounded-none border-b border-border bg-card pr-2.5 pl-1.5",
      )}
    >
      <div className="pointer-events-none flex flex-1 basis-0 items-center gap-[3px]">
        {hasSidebar ? (
          <Tooltip>
            <TooltipTrigger
              render={
                <button
                  type="button"
                  aria-label={sidebarOpen ? "Collapse sidebar" : "Open sidebar"}
                  aria-keyshortcuts={shortcutAria("sidebar")}
                  onClick={onToggleSidebar}
                  className={iconButtonClassName}
                />
              }
            >
              {sidebarOpen ? (
                <PanelLeft className="size-3.5" strokeWidth={1.75} />
              ) : (
                <PanelLeftOpen className="size-3.5" strokeWidth={1.75} />
              )}
            </TooltipTrigger>
            <TooltipContent side="bottom">
              <span className="flex items-center gap-2">
                <span>{sidebarOpen ? "Collapse sidebar" : "Open sidebar"}</span>
                <ShortcutHint tokens={shortcutTokens("sidebar")} />
              </span>
            </TooltipContent>
          </Tooltip>
        ) : null}
      </div>

      <div className="pointer-events-none flex min-w-0 items-center justify-center">
        {title ? (
          <span
            title={typeof title === "string" ? title : undefined}
            className="pointer-events-none min-w-0 truncate text-xs font-medium text-foreground"
          >
            {title}
          </span>
        ) : null}
      </div>

      <div className="pointer-events-none flex flex-1 basis-0 items-center justify-end gap-[3px]">
        <MusicMenu />
        <SectionSwitcher />
        {hasInspector ? (
          <Tooltip>
            <TooltipTrigger
              render={
                <button
                  type="button"
                  aria-label={
                    inspectorOpen ? "Collapse inspector" : "Open inspector"
                  }
                  aria-pressed={inspectorOpen}
                  aria-keyshortcuts={shortcutAria("rail")}
                  onClick={onToggleInspector}
                  className={iconButtonClassName}
                />
              }
            >
              {inspectorOpen ? (
                <PanelRight className="size-3.5" strokeWidth={1.75} />
              ) : (
                <PanelRightOpen className="size-3.5" strokeWidth={1.75} />
              )}
            </TooltipTrigger>
            <TooltipContent side="bottom">
              <span className="flex items-center gap-2">
                <span>
                  {inspectorOpen ? "Collapse inspector" : "Open inspector"}
                </span>
                <ShortcutHint tokens={shortcutTokens("rail")} />
              </span>
            </TooltipContent>
          </Tooltip>
        ) : null}
        <span
          aria-hidden
          className="pointer-events-none mx-1 h-[1.125rem] w-px shrink-0 bg-border"
        />
        <WindowControls />
      </div>
    </header>
  );
};

interface PageFrameProps {
  title?: ReactNode;
  sidebar?: ReactNode;
  sidebarOpen?: boolean;
  onSidebarOpenChange?: (open: boolean) => void;
  inspector?: ReactNode;
  /** Drop the gutters between sidebar, main pane and inspector so grid borders meet. */
  flush?: boolean;
  children: ReactNode;
}

type CompactPanel = "sidebar" | "inspector" | null;

const DESKTOP_QUERY = "(min-width: 1024px)";

/**
 * The desktop frame: a full-height flat card sidebar owning the top-left
 * corner, then the right column with the 42px top bar over the main pane and
 * docked inspector. Open panes are separated from the main view by a gap-2
 * gutter so both sidebars can be open without the three surfaces colliding.
 *
 * Below lg both panes leave the row and become exclusive overlays. The
 * compact overlay choice is local, so opening one panel over the other never
 * clears the other panel's docked preference for when the window widens back.
 */
export const PageFrame: React.FC<PageFrameProps> = ({
  title,
  sidebar,
  sidebarOpen = true,
  onSidebarOpenChange,
  inspector,
  flush = false,
  children,
}) => {
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const [compactPanel, setCompactPanel] = useState<CompactPanel>(null);
  const railOpen = useUIStateStore((state) => state.chatState.railOpen);
  const setChatState = useUIStateStore((state) => state.setChatState);

  const hasSidebar = sidebar !== undefined && sidebar !== null;
  const hasInspector = inspector !== undefined && inspector !== null;

  const sidebarVisible =
    hasSidebar &&
    (isDesktop ? sidebarOpen : compactPanel === "sidebar" && sidebarOpen);
  const inspectorVisible =
    hasInspector &&
    (isDesktop ? railOpen : compactPanel === "inspector" && railOpen);

  const setSidebarOpen = (open: boolean) => {
    onSidebarOpenChange?.(open);
    if (isDesktop) return;
    setCompactPanel((current) =>
      open ? "sidebar" : current === "sidebar" ? null : current,
    );
  };

  const setInspectorOpen = (open: boolean) => {
    setChatState({ railOpen: open });
    if (isDesktop) return;
    setCompactPanel((current) =>
      open ? "inspector" : current === "inspector" ? null : current,
    );
  };

  const toggleSidebar = () => {
    if (!hasSidebar) return;
    setSidebarOpen(!sidebarVisible);
  };

  const toggleInspector = () => {
    if (!hasInspector) return;
    setInspectorOpen(!inspectorVisible);
  };

  useHotkey(shortcutKeys("sidebar"), toggleSidebar, { ignoreInputs: false });
  useHotkey(shortcutKeys("rail"), toggleInspector, { ignoreInputs: false });

  useEffect(() => {
    if (isDesktop || !compactPanel) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      const target = event.target;
      if (
        target instanceof Element &&
        target.closest('[role="dialog"], [role="alertdialog"]')
      ) {
        return;
      }
      if (compactPanel === "sidebar") onSidebarOpenChange?.(false);
      else setChatState({ railOpen: false });
      setCompactPanel(null);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isDesktop, compactPanel, onSidebarOpenChange, setChatState]);

  const layout = {
    compact: !isDesktop,
    sidebarOpen: sidebarVisible,
    inspectorOpen: inspectorVisible,
    setSidebarOpen,
    setInspectorOpen,
    toggleSidebar,
    toggleInspector,
  };

  return (
    <FrameLayoutContext.Provider value={layout}>
      <div className="flex h-full min-h-0 min-w-0 w-full flex-1 overflow-hidden rounded-none bg-background">
        {hasSidebar ? (
          <FeatureSidebar
            isOpen={sidebarVisible}
            onOpenChange={setSidebarOpen}
          >
            {sidebar}
          </FeatureSidebar>
        ) : null}

        <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col">
          <TopBar
            title={title}
            hasSidebar={hasSidebar}
            sidebarOpen={sidebarVisible}
            onToggleSidebar={toggleSidebar}
            hasInspector={hasInspector}
            inspectorOpen={inspectorVisible}
            onToggleInspector={toggleInspector}
          />
          <div
            className={cn(
              "flex min-h-0 min-w-0 flex-1 overflow-hidden",
              sidebarVisible && !flush && "lg:pl-2",
              inspectorVisible && !flush && "lg:gap-2",
            )}
          >
            <main className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-none bg-background">
              {children}
            </main>
            {inspector}
          </div>
        </div>
      </div>
    </FrameLayoutContext.Provider>
  );
};

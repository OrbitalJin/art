import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronDown, CloudDownload, Music, Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import { overlaySurfaceClassName } from "@/components/ui/overlay";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Player } from "@/components/interval/player";
import { SettingsDialog } from "@/components/settings/settings-dialog";
import { UpdaterDialog } from "@/components/updater-dialog";
import { useIntervalStore } from "@/lib/store/use-interval-store";
import { Command } from "@/components/command";
import {
  useNavigation,
  type NavigationItem,
} from "@/components/layout/navigation";
import { WindowControls } from "@/components/layout/window-controls";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";
import { PanelRow } from "@/components/ui/panel-row";
import { ShortcutHint } from "@/components/ui/kbd";
import { sectionShortcut, shortcutTokens } from "@/lib/shortcuts";
import { usePointerNearEdge } from "@/hooks/use-pointer-near-edge";
import { useFloatingControlsGhost } from "@/hooks/use-floating-controls-ghost";
import { useChromeVisibility } from "@/contexts/chrome-context";

const iconButtonClassName = cn(
  "flex items-center justify-center rounded-full",
  "text-muted-foreground transition-colors",
  "hover:bg-accent hover:text-foreground",
);

const MusicMenu = ({ className }: { className?: string }) => {
  const playing = useIntervalStore((state) => state.playing);

  if (!playing) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <button
            type="button"
            aria-label="Music player"
            className={cn(iconButtonClassName, className)}
          />
        }
      >
        <Music
          strokeWidth={1.75}
          className="size-3.5 animate-pulse text-primary"
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side="bottom"
        align="end"
        // The player owns its surface, border and blur; the popup wrapper must
        // not clip its rounded corners or paint the default ring/bg over it.
        className="w-auto overflow-visible rounded-2xl border-none bg-transparent p-0 shadow-none ring-0"
      >
        <Player variant="floating" />
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

const UpdateBadge = () => {
  return (
    <span className="flex items-center gap-1.5 rounded-full bg-green-400/10 px-1.5 py-0.5 text-2xs font-medium text-green-400">
      <span className="relative flex size-1.5">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-green-400 opacity-75" />
        <span className="relative inline-flex size-1.5 rounded-full bg-green-400" />
      </span>
      New
    </span>
  );
};

interface MenuRowProps {
  onOpen: () => void;
}

const SettingsMenuItem = ({ onOpen }: MenuRowProps) => {
  const open = useUIStateStore((state) => state.settingsDialogOpen);
  const setOpen = useUIStateStore((state) => state.setSettingsDialogOpen);

  return (
    <PanelRow
      onClick={() => {
        setOpen(true);
        onOpen();
      }}
      active={open}
      label="Settings"
      icon={<Settings strokeWidth={1.75} className="size-4 shrink-0" />}
    />
  );
};

const UpdatesMenuItem = ({ onOpen }: MenuRowProps) => {
  const open = useUIStateStore((state) => state.updateDialogOpen);
  const setOpen = useUIStateStore((state) => state.setUpdateDialogOpen);
  const updateAvailable = useUIStateStore((state) => state.updateAvailable);

  const iconClassName = cn(
    "size-4 shrink-0",
    updateAvailable && "text-green-400",
  );

  return (
    <PanelRow
      onClick={() => {
        setOpen(true);
        onOpen();
      }}
      active={open}
      label="Updates"
      icon={<CloudDownload strokeWidth={1.75} className={iconClassName} />}
      trailing={updateAvailable ? <UpdateBadge /> : null}
    />
  );
};

interface ModeRowProps {
  item: NavigationItem;
  selected: boolean;
  onSelect: () => void;
}

const ModeRow = ({ item, selected, onSelect }: ModeRowProps) => {
  const Icon = selected ? item.activeIcon : item.icon;

  const iconClassName = cn("size-4 shrink-0", selected && "text-primary");

  const hintClassName = cn(
    "rounded-md border border-border/50 bg-background/40 px-1.5 py-0.5",
    "text-2xs font-medium tabular-nums text-muted-foreground/70",
    "transition-opacity",
    selected ? "opacity-100" : "opacity-0 group-hover/row:opacity-100",
  );

  return (
    <PanelRow
      onClick={onSelect}
      aria-current={selected ? "page" : undefined}
      active={selected}
      label={item.label}
      icon={<Icon strokeWidth={1.75} className={iconClassName} />}
      trailing={
        <kbd className={hintClassName}>
          {sectionShortcut(Number(item.shortcut)).tokens.join(" ")}
        </kbd>
      }
    />
  );
};

interface ClusterProps {
  items: NavigationItem[];
  isSelected: (item: NavigationItem) => boolean;
  revealed: boolean;
}

const Cluster = ({ items, isSelected, revealed }: ClusterProps) => {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const pillRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [anchorOffset, setAnchorOffset] = useState({ side: 8, align: 0 });

  const current = items.find(isSelected);
  const CurrentIcon = current?.activeIcon;

  const handleSelect = (href: string) => {
    navigate(href);
    setOpen(false);
  };

  // Radix anchors the panel to the trigger button, but the panel used to hang
  // off the whole pill. Re-anchor it to the pill on open by measuring the
  // difference between the pill and the trigger.
  const handleOpenChange = (next: boolean) => {
    if (next) {
      const pill = pillRef.current;
      const trigger = triggerRef.current;
      if (pill && trigger) {
        const pillRect = pill.getBoundingClientRect();
        const triggerRect = trigger.getBoundingClientRect();
        setAnchorOffset({
          side: 8 + (pillRect.bottom - triggerRect.bottom),
          align: triggerRect.right - pillRect.right,
        });
      }
    }
    setOpen(next);
  };

  // No opacity on this wrapper: WebKit composites an opacity group, and a
  // backdrop-filter inside one samples nothing (the blur silently disappears).
  // The fade lives on the pill itself, which owns the filter.
  const wrapperClassName = cn(
    revealed ? "pointer-events-auto" : "pointer-events-none",
    "[&:has([aria-expanded=true])]:pointer-events-auto",
    "focus-within:pointer-events-auto",
  );

  const pillClassName = cn(
    "flex items-center gap-1.5 rounded-3xl p-1.5",
    "border border-border",
    // Tailwind v4 emits only the unprefixed backdrop-filter; WebKitGTK (Tauri on
    // Linux) needs the -webkit- prefix for the glass effect to render.
    "backdrop-blur-xl [-webkit-backdrop-filter:blur(24px)] shadow-lg shadow-black/10",
    "transition-[background-color,opacity] duration-200 ease-out",
    open ? "bg-card/70" : "bg-card/30 hover:bg-card/50",
    // Out of the way until the pointer comes near the corner, and kept on
    // screen while a menu it opened is up.
    revealed
      ? "opacity-100"
      : "pointer-events-none opacity-0 [&:has([aria-expanded=true])]:pointer-events-auto [&:has([aria-expanded=true])]:opacity-100 focus-within:pointer-events-auto focus-within:opacity-100",
  );

  const triggerClassName = cn(
    "flex h-6 items-center gap-1.5 rounded-3xl pl-2 pr-1.5 outline-none",
    "text-muted-foreground transition-colors",
    "hover:bg-accent hover:text-foreground",
    "focus-visible:ring-2 focus-visible:ring-ring/50",
  );

  const chevronClassName = cn(
    "size-3 transition-transform duration-200",
    open && "rotate-180",
  );

  const panelClassName = cn(
    "w-56 origin-top-right rounded-2xl p-1.5",
    overlaySurfaceClassName,
    "shadow-xl shadow-black/15 ring-1 ring-inset ring-foreground/5",
  );

  return (
    <div className={wrapperClassName}>
      <div ref={pillRef} data-tauri-drag-region className={pillClassName}>
        <DropdownMenu open={open} onOpenChange={handleOpenChange}>
          <DropdownMenuTrigger
            render={
              <button
                ref={triggerRef}
                type="button"
                aria-label={open ? "Hide navigation" : "Show navigation"}
                className={triggerClassName}
              />
            }
          >
            {CurrentIcon && (
              <CurrentIcon
                strokeWidth={1.75}
                className="size-3.5 text-primary"
              />
            )}
            <ChevronDown strokeWidth={2.25} className={chevronClassName} />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            side="bottom"
            align="end"
            sideOffset={anchorOffset.side}
            alignOffset={anchorOffset.align}
            className={panelClassName}
          >
            <DropdownMenuGroup>
              <div className="flex flex-col gap-0.5">
                {items.map((item) => (
                  <ModeRow
                    key={item.base}
                    item={item}
                    selected={isSelected(item)}
                    onSelect={() => handleSelect(item.href)}
                  />
                ))}
              </div>
            </DropdownMenuGroup>

            <DropdownMenuSeparator className="mx-1 my-1.5 h-px bg-border/50" />

            <div className="flex flex-col gap-0.5">
              <UpdatesMenuItem onOpen={() => setOpen(false)} />
              <SettingsMenuItem onOpen={() => setOpen(false)} />
            </div>

            <DropdownMenuSeparator className="mx-1 my-1.5 h-px bg-border/50" />

            <div className="flex items-center justify-between gap-3 px-2 py-1 text-2xs text-muted-foreground/70">
              <span>Hold to hide chrome</span>
              <ShortcutHint tokens={shortcutTokens("hideChrome")} compact />
            </div>
          </DropdownMenuContent>
        </DropdownMenu>
        <MusicMenu className="size-6" />
        <div className="flex flex-row gap-1 pointer-events-none">
          <span aria-hidden className="h-3.5 w-px bg-border/60" />
          <span aria-hidden className="h-3.5 w-px bg-border/60" />
          <span aria-hidden className="h-3.5 w-px bg-border/60" />
          <span aria-hidden className="h-3.5 w-px bg-border/60" />
        </div>
        <WindowControls />
      </div>
    </div>
  );
};

/** How close to the top-right corner the pointer has to come to show the chrome. */
const REVEAL_SIZE = { width: 420, height: 96 };

export const Chrome = () => {
  const { items, isSelected } = useNavigation();
  // The pill floats over the page, so where it ghosts it stays invisible until
  // you reach for the corner — and the window controls come back with it.
  const nearCorner = usePointerNearEdge({
    region: "top-right",
    ...REVEAL_SIZE,
  });

  // On most pages the pill stays visible so the page never looks empty; only
  // where the content runs into the corner does it ghost until reached for.
  const ghost = useFloatingControlsGhost();
  // Ctrl+G hides it outright (even at the corner); scrolling down tucks it
  // away until the user scrolls back up or reaches for the corner.
  const { holding, scrollingDown } = useChromeVisibility();
  const concealed = holding || (!nearCorner && (ghost || scrollingDown));

  return (
    <>
      <div className="pointer-events-none absolute inset-x-0 z-50 flex justify-end p-2">
        <Cluster items={items} isSelected={isSelected} revealed={!concealed} />
      </div>
      <SettingsDialog />
      <UpdaterDialog />
      <Command items={items} />
    </>
  );
};

import { Fragment, useEffect, type ReactNode } from "react";
import { Maximize2, PanelRightOpen, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useHotkey } from "@tanstack/react-hotkeys";
import {
  overlayScrimClassName,
  overlaySurfaceClassName,
} from "@/components/ui/overlay";
import { cn } from "@/lib/utils";
import { shortcutAria, shortcutKeys, shortcutTokens } from "@/lib/shortcuts";
import {
  railClose,
  railPin,
  railSelect,
  railToggle,
  type FloatingRailChange,
  type FloatingRailState,
} from "./floating-rail-state";

export interface RailTab {
  id: string;
  label: string;
  icon: LucideIcon;
  /** Longer title for tooltips, e.g. "Access · Ask to write". */
  title?: string;
  panel: ReactNode;
  /** Include this tab's panel in the pinned full stack. Defaults to true. */
  inStack?: boolean;
  badge?: number;
  /**
   * State pigment for the strip icon, so a setting that changes what the
   * surface may do is legible while the rail is closed (access mode).
   */
  tone?: string;
}

export interface FloatingRailControl extends FloatingRailState {
  setRail: (partial: FloatingRailChange) => void;
}

interface Props {
  /** "Session" or "Page" — the rail is one object with two section sets. */
  label: string;
  tabs: RailTab[];
  rail: FloatingRailControl;
  /** Replaces the pinned stack, e.g. the ephemeral side chat. */
  takeover?: ReactNode;
  takeoverLabel?: string;
}

const panelIconButtonClassName = cn(
  "flex size-6 shrink-0 items-center justify-center rounded-md",
  "text-content-secondary outline-none transition-colors",
  "hover:bg-accent hover:text-accent-foreground",
  "focus-visible:ring-2 focus-visible:ring-ring/50",
);

/**
 * The context shelf. A 44px strip of section icons floats at the right edge;
 * clicking one peeks that section over the page with a scrim, and clicking it
 * again (or the expand control, or `Mod+.`) pins the whole stack beside it.
 * Nothing reserves a column, so page content keeps its full width until you
 * actually open something.
 */
export const RailShell: React.FC<Props> = ({
  label,
  tabs,
  rail,
  takeover,
  takeoverLabel,
}) => {
  const { railOpen, railPinned, railSection, setRail } = rail;
  const railHint = shortcutTokens("rail").join("+");

  const toggle = () => setRail(railToggle({ railOpen, railPinned }));

  useHotkey(shortcutKeys("rail"), toggle, { ignoreInputs: false });

  // Esc dismisses whatever the rail is showing, peek or pinned stack. A
  // takeover owns its own Esc (the side chat closes itself).
  const takeoverVisible = railOpen && railPinned && Boolean(takeover);

  useEffect(() => {
    if (!railOpen || takeoverVisible) return;
    const onKey = (event: KeyboardEvent) => {
      if (
        event.key !== "Escape" ||
        event.defaultPrevented ||
        event.isComposing
      ) {
        return;
      }
      const target = event.target;
      if (
        target instanceof Element &&
        target.closest('[role="dialog"], [role="alertdialog"]')
      ) {
        return;
      }
      setRail(railClose());
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [railOpen, takeoverVisible, setRail]);

  const peekTab =
    railOpen && !railPinned
      ? (tabs.find((tab) => tab.id === railSection) ?? tabs[0])
      : undefined;

  const strip = (
    <aside
      aria-label={`${label} rail`}
      className={cn(
        "absolute right-2 top-1/2 z-40 flex w-10 -translate-y-1/2 flex-col items-center gap-1",
        "rounded-xl py-1.5 shadow-lg",
        overlaySurfaceClassName,
      )}
    >
      <button
        type="button"
        aria-label={`Toggle the ${label.toLowerCase()} rail (${railHint})`}
        aria-keyshortcuts={shortcutAria("rail")}
        aria-pressed={railOpen && railPinned}
        title={`Toggle the ${label.toLowerCase()} rail (${railHint})`}
        onClick={toggle}
        className={cn(
          "relative flex size-[30px] items-center justify-center rounded-[6px] text-content-tertiary outline-none transition-colors",
          "hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50",
          railOpen && railPinned && "text-foreground",
        )}
      >
        <PanelRightOpen className="size-3.5" strokeWidth={1.75} />
      </button>
      <span aria-hidden className="my-[3px] h-px w-4 bg-border" />
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const active = railOpen && tab.id === railSection;
        return (
          <button
            key={tab.id}
            type="button"
            title={tab.title ?? tab.label}
            aria-label={tab.label}
            aria-pressed={active}
            onClick={() =>
              setRail(
                railSelect({ railOpen, railPinned, railSection }, tab.id),
              )
            }
            className={cn(
              "relative flex size-[30px] items-center justify-center rounded-[6px] text-content-tertiary outline-none transition-colors",
              "hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50",
              active && "bg-accent",
              !tab.tone && active && "text-foreground",
              tab.tone,
            )}
          >
            <Icon className="size-3.5" strokeWidth={1.75} />
            {tab.badge ? (
              <span className="absolute -right-0.5 -top-0.5 flex size-3 items-center justify-center rounded-full bg-amber-500 font-mono text-3xs leading-none text-background">
                {tab.badge}
              </span>
            ) : null}
          </button>
        );
      })}
    </aside>
  );

  const panelClassName = cn(
    "absolute right-[3.5rem] top-1/2 z-40 flex max-h-[calc(100%-2rem)] -translate-y-1/2 flex-col overflow-hidden",
    "rounded-xl shadow-2xl",
    overlaySurfaceClassName,
    "animate-in fade-in duration-150 motion-reduce:animate-none",
  );

  if (railOpen && takeoverVisible && takeover) {
    return (
      <>
        {strip}
        <aside
          aria-label={takeoverLabel ?? label}
          className={cn(
            panelClassName,
            "h-[calc(100%-2rem)] w-[308px] max-w-[calc(100%-4.5rem)]",
          )}
        >
          <div className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden">
            {takeover}
          </div>
        </aside>
      </>
    );
  }

  if (peekTab) {
    const PeekIcon = peekTab.icon;

    return (
      <>
        {strip}
        <div
          className={cn(
            "absolute inset-0 z-30 animate-in fade-in duration-150 motion-reduce:animate-none",
            overlayScrimClassName,
          )}
          onClick={() => setRail(railClose())}
        />
        <aside
          aria-label={`${peekTab.label} ${label}`}
          className={cn(
            panelClassName,
            "w-[308px] max-w-[calc(100%-4.5rem)]",
          )}
        >
          <header className="flex h-[38px] shrink-0 items-center gap-2 border-b border-border px-2 pl-3">
            <PeekIcon
              strokeWidth={1.75}
              className="size-3.5 shrink-0 text-content-secondary"
            />
            <span className="truncate text-xs font-medium text-foreground">
              {peekTab.label}
            </span>
            <div className="ml-auto flex items-center gap-0.5">
              <button
                type="button"
                aria-label="Open the full rail"
                title={`Open the full rail (${railHint})`}
                onClick={() => setRail(railPin())}
                className={panelIconButtonClassName}
              >
                <Maximize2 className="size-3.5" strokeWidth={1.75} />
              </button>
              <button
                type="button"
                aria-label="Close peek"
                onClick={() => setRail(railClose())}
                className={panelIconButtonClassName}
              >
                <X className="size-3.5" strokeWidth={1.75} />
              </button>
            </div>
          </header>

          <div className="min-h-0 overflow-y-auto overflow-x-hidden pb-2">
            {peekTab.panel}
          </div>

          <footer className="flex h-[30px] shrink-0 items-center gap-2 border-t border-border px-3 text-2xs text-content-tertiary">
            <span>Esc closes</span>
            <button
              type="button"
              onClick={() => setRail(railPin())}
              className="ml-auto font-mono text-3xs outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              {railHint} pin open
            </button>
          </footer>
        </aside>
      </>
    );
  }

  return (
    <>
      {strip}
      {railOpen ? (
        <aside
          aria-label={`${label} rail`}
          className={cn(
            panelClassName,
            "w-[288px] max-w-[calc(100%-4.5rem)]",
          )}
        >
          <header className="flex h-[38px] shrink-0 items-center gap-2 border-b border-border px-3">
            <span className="text-2xs font-semibold tracking-[0.02em] text-content-secondary">
              {label}
            </span>
            <div className="ml-auto flex items-center gap-1">
              <kbd className="rounded border border-border px-1 font-mono text-2xs leading-4 text-content-tertiary">
                {railHint}
              </kbd>
              <button
                type="button"
                aria-label="Close rail"
                onClick={() => setRail(railClose())}
                className={panelIconButtonClassName}
              >
                <X className="size-3.5" strokeWidth={1.75} />
              </button>
            </div>
          </header>

          <div className="min-h-0 overflow-y-auto overflow-x-hidden pb-2">
            {tabs
              .filter((tab) => tab.inStack !== false)
              .map((tab) => (
                <Fragment key={tab.id}>{tab.panel}</Fragment>
              ))}
          </div>
        </aside>
      ) : null}
    </>
  );
};

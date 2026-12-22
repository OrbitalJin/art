import type { ReactNode } from "react";
import { useEffect } from "react";
import { Maximize2, PanelRightOpen, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useHotkey } from "@tanstack/react-hotkeys";
import { Button } from "@/components/ui/button";
import { overlayScrimClassName, overlaySurfaceClassName } from "@/components/ui/overlay";
import { cn } from "@/lib/utils";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";
import { shortcutKeys, shortcutTokens } from "@/lib/shortcuts";

export interface RailTarget {
  id: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
  /**
   * State pigment for the strip icon, so a setting that changes what the
   * surface may do is legible while the rail is closed (access mode).
   */
  tone?: string;
  /**
   * Section opened by this target. Status sections (Needs you, Plan) live
   * above the disclosures, so they open the rail at the top instead.
   */
  section?: string | null;
  /** An action target opens its own surface instead of peeking a section. */
  onClick?: () => void;
}

interface Props {
  /** "Session" or "Page" — the rail is one object with two section sets. */
  label: string;
  targets: RailTarget[];
  /** The whole stack, shown when the rail is pinned open. */
  children: ReactNode;
  /** One section on its own, shown as a peek over the thread. */
  peek?: (sectionId: string | null) => ReactNode;
}

const sectionOf = (target: RailTarget) => target.section ?? target.id;

/**
 * The context shelf. A 44px strip of section icons hangs below the window
 * chrome; clicking one peeks that section over the thread, and `Mod+.` pins the
 * whole stack beside it. Nothing reserves a column, so the thread keeps its
 * width until you actually open something.
 */
export const RailShell: React.FC<Props> = ({
  label,
  targets,
  children,
  peek,
}) => {
  const railOpen = useUIStateStore((state) => state.chatState.railOpen);
  const railPinned = useUIStateStore((state) => state.chatState.railPinned);
  const railSection = useUIStateStore((state) => state.chatState.railSection);
  const setChatState = useUIStateStore((state) => state.setChatState);

  const close = () => setChatState({ railOpen: false });
  const pin = () => setChatState({ railOpen: true, railPinned: true });
  const railHint = shortcutTokens("rail").join("+");

  // The strip button and Mod+. share one toggle: closed opens the full stack,
  // a peek expands to the full stack, and the pinned stack closes again.
  const toggle = () => {
    if (!railOpen) {
      pin();
      return;
    }
    if (railPinned) {
      close();
      return;
    }
    pin();
  };

  useHotkey(shortcutKeys("rail"), toggle);

  // Escape dismisses whatever the rail is showing, peek or pinned stack.
  useEffect(() => {
    if (!railOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setChatState({ railOpen: false });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [railOpen, setChatState]);

  const peekTarget = targets.find(
    (target) => !target.onClick && sectionOf(target) === railSection,
  );
  const peekContent = peek && peekTarget ? peek(sectionOf(peekTarget)) : null;

  const stripClassName = cn(
    "absolute right-2 top-1/2 z-40 flex w-10 -translate-y-1/2 flex-col items-center gap-1",
    "rounded-xl py-1.5 shadow-lg",
    overlaySurfaceClassName,
  );

  const iconClassName =
    "relative flex size-[30px] items-center justify-center rounded-[6px] text-muted-foreground/60 outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50";

  const strip = (
    <aside className={stripClassName}>
      <button
        type="button"
        aria-label={`Toggle the ${label.toLowerCase()} rail (${railHint})`}
        aria-pressed={railOpen && railPinned}
        onClick={toggle}
        className={cn(iconClassName, railPinned && "text-foreground")}
      >
        <PanelRightOpen className="size-3.5" strokeWidth={1.75} />
      </button>
      <span aria-hidden className="my-[3px] h-px w-4 bg-border/50" />
      {targets.map((target) => {
        const Icon = target.icon;
        const active = !target.onClick && railOpen && sectionOf(target) === railSection;
        return (
          <button
            key={target.id}
            type="button"
            title={target.label}
            aria-label={target.label}
            aria-haspopup={target.onClick ? "dialog" : undefined}
            aria-pressed={target.onClick ? undefined : active}
            onClick={() => {
              if (target.onClick) {
                target.onClick();
                return;
              }
              // First click peeks the section; clicking it again expands.
              if (railOpen && !railPinned && sectionOf(target) === railSection) {
                pin();
                return;
              }
              setChatState({
                railOpen: true,
                railPinned: false,
                railSection: sectionOf(target),
              });
            }}
            className={cn(
              iconClassName,
              active && "bg-accent",
              !target.tone && active && "text-foreground",
              target.tone,
            )}
          >
            <Icon className="size-3.5" strokeWidth={1.75} />
            {target.badge ? (
              <span className="absolute -right-0.5 -top-0.5 flex size-3 items-center justify-center rounded-full bg-amber-500 font-mono text-3xs leading-none text-background">
                {target.badge}
              </span>
            ) : null}
          </button>
        );
      })}
    </aside>
  );

  const panelClassName = cn(
    // Beside the strip, centered on the same axis, sized to its content.
    "absolute right-[3.5rem] top-1/2 z-40 flex max-h-[calc(100%-8rem)] -translate-y-1/2 flex-col overflow-hidden rounded-xl",
    overlaySurfaceClassName,
    "shadow-2xl",
    "animate-in fade-in duration-150",
  );

  // A peek is one section over the thread. With no section (or no sections
  // provided) it falls back to the pinned stack.
  if (railOpen && !railPinned && peekContent) {
    const PeekIcon = peekTarget?.icon;

    return (
      <>
        {strip}
        <div
          className={cn(
            "absolute inset-0 z-30 animate-in fade-in duration-150",
            overlayScrimClassName,
          )}
          onClick={close}
        />
        <aside className={cn(panelClassName, "w-[308px]")}>
          <header className="flex h-[38px] shrink-0 items-center gap-2 border-b border-border/70 px-2 pl-3">
            {PeekIcon ? (
              <PeekIcon
                strokeWidth={1.75}
                className="size-3.5 text-muted-foreground/70"
              />
            ) : null}
            <span className="text-xs font-medium text-foreground/80">
              {peekTarget?.label ?? label}
            </span>
            <div className="ml-auto flex items-center gap-0.5">
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label="Open the full rail"
                title={`Open the full rail (${railHint})`}
                onClick={pin}
                className="size-6 text-muted-foreground/60 hover:text-foreground"
              >
                <Maximize2 className="size-3.5" strokeWidth={1.75} />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label="Close peek"
                onClick={close}
                className="size-6 text-muted-foreground/60 hover:text-foreground"
              >
                <X className="size-3.5" strokeWidth={1.75} />
              </Button>
            </div>
          </header>

          <div className="min-h-0 overflow-y-auto overflow-x-hidden px-1.5 py-2">
            {peekContent}
          </div>

          <footer className="flex h-[30px] shrink-0 items-center gap-2 border-t border-border/70 px-3 text-2xs text-muted-foreground/55">
            <span>Esc closes</span>
            <button
              type="button"
              onClick={pin}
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
        <aside className={cn(panelClassName, "w-[288px]")}>
          <header className="flex h-[38px] shrink-0 items-center gap-2 border-b border-border/70 px-3">
            <span className="text-2xs font-semibold tracking-[0.02em] text-muted-foreground/60">
              {label}
            </span>
            <div className="ml-auto flex items-center gap-1">
              <kbd className="rounded border border-border/50 px-1 font-mono text-2xs leading-4 text-muted-foreground/50">
                {railHint}
              </kbd>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label="Close context rail"
                onClick={close}
                className="size-6 text-muted-foreground/60 hover:text-foreground"
              >
                <X className="size-3.5" strokeWidth={1.75} />
              </Button>
            </div>
          </header>

          <div className="min-h-0 overflow-y-auto overflow-x-hidden pb-2">
            {children}
          </div>
        </aside>
      ) : null}
    </>
  );
};

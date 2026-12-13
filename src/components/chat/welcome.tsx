import React, { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import { useSessionIndex } from "@/lib/store/session/index-store";
import { ShortcutHint } from "@/components/ui/kbd";
import { shortcutTokens } from "@/lib/shortcuts";

const greetingFor = (now: Date): string => {
  const hour = now.getHours();
  if (hour < 5) return "Still up";
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
};

const relativeTime = (timestamp: number): string => {
  const minutes = Math.floor((Date.now() - timestamp) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);
  if (days === 1) return "yesterday";
  if (days < 7) return `${days}d ago`;

  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks}w ago`;

  return `${Math.floor(days / 30)}mo ago`;
};

const Reveal: React.FC<{
  delay: number;
  className?: string;
  children: React.ReactNode;
}> = ({ delay, className, children }) => {
  const revealClassName = cn(
    "animate-in fade-in slide-in-from-bottom-1 duration-500 ease-out fill-mode-backwards",
    className,
  );
  const revealStyle = { animationDelay: `${delay}ms` };

  return (
    <div className={revealClassName} style={revealStyle}>
      {children}
    </div>
  );
};

const SectionLabel: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => (
  <div className="mb-1 flex items-center gap-2.5 text-2xs font-medium text-muted-foreground/60">
    <span>{children}</span>
    <span aria-hidden className="h-px flex-1 bg-border/50" />
  </div>
);

const RecentRow: React.FC<{
  title: string;
  updatedAt: number;
  onOpen: () => void;
}> = ({ title, updatedAt, onOpen }) => {
  const rowClassName = cn(
    "group flex w-full cursor-pointer items-center gap-4 py-2 text-left outline-none",
  );

  const titleClassName = cn(
    "min-w-0 flex-1 truncate text-sm text-muted-foreground/70",
    "transition-colors duration-150",
    "group-hover:text-foreground group-focus-visible:text-foreground",
  );

  const timeClassName = cn(
    "shrink-0 text-2xs tabular-nums text-muted-foreground/45",
    "transition-colors duration-150",
    "group-hover:text-muted-foreground/70 group-focus-visible:text-muted-foreground/70",
  );

  return (
    <button type="button" onClick={onOpen} className={rowClassName}>
      <span className={titleClassName}>{title}</span>
      <span className={timeClassName}>{relativeTime(updatedAt)}</span>
    </button>
  );
};

const ShortcutRow: React.FC<{
  label: string;
  tokens: readonly string[];
}> = ({ label, tokens }) => (
  <div className="flex w-full items-center gap-4 py-1.5 text-left">
    <span className="min-w-0 flex-1 truncate text-sm font-light text-muted-foreground/70">
      {label}
    </span>
    <ShortcutHint tokens={tokens} compact className="shrink-0 opacity-70" />
  </div>
);

const WelcomeMessage: React.FC = () => {
  const navigate = useNavigate();

  const userProfile = useSettingsStore((state) => state.userProfile);
  const sessions = useSessionIndex((state) => state.sessions);
  const activeId = useSessionIndex((state) => state.activeId);

  const greeting = useMemo(() => greetingFor(new Date()), []);

  const recents = useMemo(() => {
    return sessions
      .filter(
        (session) =>
          !session.archived &&
          !session.settledAt &&
          session.id !== activeId &&
          !session.readOnly,
      )
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, 3);
  }, [sessions, activeId]);

  const firstName = userProfile.name?.trim().split(" ")[0] || "there";

  const containerClassName = cn(
    "mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-6 select-none",
  );

  const glowClassName = cn(
    "pointer-events-none absolute -left-12 -top-20 -z-10 size-72",
    "rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--primary)_9%,transparent),transparent)]",
  );

  return (
    <div className={containerClassName}>
      <Reveal delay={0} className="relative isolate">
        <div aria-hidden className={glowClassName} />
        <h1 className="font-serif text-4xl leading-[1.12] tracking-[-0.01em] text-foreground">
          {greeting}, {firstName}.
        </h1>
        <p className="mt-2 text-sm text-muted-foreground/60">
          What should we get done?
        </p>
      </Reveal>

      {recents.length > 0 && (
        <Reveal delay={220} className="mt-10 flex flex-col">
          <SectionLabel>Recent</SectionLabel>
          {recents.map((session) => (
            <RecentRow
              key={session.id}
              title={session.title}
              updatedAt={session.updatedAt}
              onOpen={() => navigate(`/session/${session.id}`)}
            />
          ))}
        </Reveal>
      )}

      <Reveal delay={140} className="mt-10 flex flex-col">
        <SectionLabel>Shortcuts</SectionLabel>
        <ShortcutRow label="Quick answer" tokens={["?"]} />
        <ShortcutRow
          label="Command palette"
          tokens={shortcutTokens("commandPalette")}
        />
        <ShortcutRow
          label="Focus composer"
          tokens={shortcutTokens("focusComposer")}
        />
        <ShortcutRow
          label="Toggle sidebar"
          tokens={shortcutTokens("sidebar")}
        />
        <ShortcutRow
          label="New session"
          tokens={shortcutTokens("newSession")}
        />
        <ShortcutRow label="Toggle rail" tokens={shortcutTokens("rail")} />
      </Reveal>
    </div>
  );
};

export default WelcomeMessage;

import { Check, GitBranch } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDateAsAgo } from "@/lib/utils";
import { useSessionIndex } from "@/lib/store/session/index-store";
import { toggleSessionSettled } from "@/lib/store/session/commands";

/**
 * The thread's own header: which session you are in and when it last moved.
 * The window chrome is global; this is the page.
 */
export const ThreadHeader: React.FC = () => {
  const session = useSessionIndex((state) =>
    state.sessions.find((entry) => entry.id === state.activeId),
  );

  if (!session) return null;

  return (
    <header className="mx-auto flex h-11 w-full max-w-3xl shrink-0 items-center gap-2">
      <h1 className="min-w-0 truncate font-bold text-foreground/85">
        {session.title}
      </h1>
      {session.branchOf ? (
        <GitBranch
          strokeWidth={1.75}
          className="size-3 shrink-0 text-muted-foreground/40"
          aria-label="Branched session"
        />
      ) : null}
      <div className="ml-auto flex shrink-0 items-center gap-2">
        {session.settledAt ? (
          <button
            type="button"
            onClick={() => toggleSessionSettled(session.id)}
            title="Reopen session"
            aria-label="Reopen session"
            className={cn(
              "flex shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5",
              "text-2xs font-medium text-muted-foreground/70",
              "outline-none transition-colors hover:bg-accent hover:text-foreground",
              "focus-visible:ring-2 focus-visible:ring-ring/50",
            )}
          >
            <Check strokeWidth={2} className="size-3" />
            Settled
          </button>
        ) : null}
        <time
          dateTime={new Date(session.updatedAt).toISOString()}
          className={cn(
            "shrink-0 font-mono text-2xs text-muted-foreground/45",
          )}
        >
          {formatDateAsAgo(session.updatedAt)}
        </time>
      </div>
    </header>
  );
};

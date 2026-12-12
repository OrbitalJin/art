import { GitBranch } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDateAsAgo } from "@/lib/utils";
import { useSessionIndex } from "@/lib/store/session/index-store";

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
    <header className="mx-auto flex h-11 w-full max-w-3xl shrink-0 items-center gap-2 px-1">
      <h1 className="min-w-0 truncate text-[13px] font-medium text-foreground/85">
        {session.title}
      </h1>
      {session.branchOf ? (
        <GitBranch
          strokeWidth={1.75}
          className="size-3 shrink-0 text-muted-foreground/40"
          aria-label="Branched session"
        />
      ) : null}
      <time
        dateTime={new Date(session.updatedAt).toISOString()}
        className={cn(
          "ml-auto shrink-0 font-mono text-[10.5px] text-muted-foreground/45",
        )}
      >
        {formatDateAsAgo(session.updatedAt)}
      </time>
    </header>
  );
};

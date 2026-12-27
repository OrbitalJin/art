import { FolderClosed, Lock, Wrench } from "lucide-react";
import type { ScopeEvent } from "@/lib/store/session/types";

const EventIcon: React.FC<{ kind: ScopeEvent["kind"] }> = ({ kind }) => {
  if (kind === "folder") return <FolderClosed className="size-3 shrink-0" />;
  if (kind === "access") return <Lock className="size-3 shrink-0" />;
  return <Wrench className="size-3 shrink-0" />;
};

/**
 * A quiet record of a mid-conversation scope change. Chat and agent are one
 * surface, so the transcript shows when access widened and under what rule.
 */
export const ScopeMarker: React.FC<{ event: ScopeEvent }> = ({ event }) => {
  const time = new Date(event.at).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div className="group mx-auto flex h-[30px] w-full max-w-3xl items-center gap-2 border-y border-border px-0.5 text-[10.5px] text-muted-foreground">
      <EventIcon kind={event.kind} />
      <span className="min-w-0 truncate font-medium text-foreground">
        {event.title}
      </span>
      {event.detail ? (
        <span className="shrink-0 font-mono text-2xs">{event.detail}</span>
      ) : null}
      <time
        dateTime={new Date(event.at).toISOString()}
        className="ml-auto shrink-0 text-3xs opacity-0 transition-opacity group-hover:opacity-100"
      >
        {time}
      </time>
    </div>
  );
};

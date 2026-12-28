import { useState } from "react";
import { ChevronRight, FolderClosed, Lock, Wrench } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ScopeEvent } from "@/lib/store/session/types";

const EventIcon: React.FC<{ kind: ScopeEvent["kind"] }> = ({ kind }) => {
  if (kind === "folder") return <FolderClosed className="size-3 shrink-0" />;
  if (kind === "access") return <Lock className="size-3 shrink-0" />;
  return <Wrench className="size-3 shrink-0" />;
};

const formatEventTime = (timestamp: number) =>
  new Date(timestamp).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

/**
 * A quiet record of a mid-conversation scope change. Chat and agent are one
 * surface, so the transcript shows when access widened and under what rule.
 */
export const ScopeMarker: React.FC<{ event: ScopeEvent }> = ({ event }) => {
  const time = formatEventTime(event.at);

  return (
    <div className="group mx-auto flex h-[30px] w-full max-w-3xl items-center gap-2 border-y border-border px-0.5 text-[10.5px] text-content-tertiary">
      <EventIcon kind={event.kind} />
      <span className="min-w-0 truncate font-medium text-content-primary">
        {event.title}
      </span>
      {event.detail ? (
        <span className="shrink-0 font-mono text-2xs text-content-tertiary">
          {event.detail}
        </span>
      ) : null}
      <time
        dateTime={new Date(event.at).toISOString()}
        className="ml-auto shrink-0 text-3xs text-content-tertiary opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100"
      >
        {time}
      </time>
    </div>
  );
};

/** Consecutive access/tool changes collapse into one expandable row. */
export const SettingsChangesMarker: React.FC<{ events: ScopeEvent[] }> = ({
  events,
}) => {
  const [open, setOpen] = useState(false);
  const count = events.length;
  const label = `${count} settings changes`;
  const firstTime = formatEventTime(events[0].at);
  const lastTime = formatEventTime(events[count - 1].at);
  const timeRange =
    firstTime === lastTime ? firstTime : `${firstTime}–${lastTime}`;

  return (
    <div className="mx-auto w-full max-w-3xl border-y border-border text-[10.5px] text-content-tertiary">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className={cn(
          "group flex h-[30px] w-full items-center gap-2 px-0.5 text-left outline-none",
          "transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/50",
        )}
      >
        <Wrench className="size-3 shrink-0" />
        <span className="min-w-0 truncate font-medium text-content-primary">
          {label}
        </span>
        <time
          dateTime={new Date(events[0].at).toISOString()}
          className="ml-auto shrink-0 font-mono text-3xs text-content-tertiary"
        >
          {timeRange}
        </time>
        <ChevronRight
          aria-hidden
          strokeWidth={1.75}
          className={cn(
            "size-3 shrink-0 text-content-tertiary transition-transform duration-150",
            open && "rotate-90",
          )}
        />
      </button>

      {open ? (
        <div className="flex flex-col border-t border-border">
          {events.map((event) => (
            <ScopeMarker key={event.id} event={event} />
          ))}
        </div>
      ) : null}
    </div>
  );
};

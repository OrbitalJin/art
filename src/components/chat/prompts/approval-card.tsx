import { useEffect, useState } from "react";
import { ChevronDown, FolderClosed, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatToolName } from "@/components/chat/messages/tools/shared";
import { resolveTool } from "@/components/chat/messages/tools/registry";
import { genericRenderer } from "@/components/chat/messages/tools/renderers/generic";
import { intentOf } from "@/components/chat/messages/tools/ledger-line";
import type { ToolCallBlock } from "@/lib/store/session/types";
import { useApprovalStore } from "@/lib/store/use-approval-store";
import type { ApprovalStatus } from "@/lib/store/use-approval-store";

interface Props {
  toolCallId: string;
  toolName: string;
  input: unknown;
  status: ApprovalStatus;
  requestedAt?: number;
  variant?: "inline" | "rail";
}

const formatInput = (input: unknown): string => {
  try {
    return JSON.stringify(input, null, 2) ?? String(input);
  } catch {
    return String(input);
  }
};

const timeOf = (at?: number): string | null => {
  if (!at) return null;
  return new Date(at).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
};

/** "waiting 12s", refreshed once a second while the request is pending. */
const useWaitingLabel = (requestedAt: number | undefined, live: boolean) => {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    if (!live) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [live]);

  if (!requestedAt) return null;
  const seconds = Math.max(0, Math.round(((now ?? requestedAt) - requestedAt) / 1000));
  if (seconds < 60) return `waiting ${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  return `waiting ${minutes}m`;
};

const pathOf = (input: unknown): string | null => {
  if (typeof input !== "object" || input === null) return null;
  const folder = (input as { folder?: unknown }).folder;
  const path = (input as { path?: unknown }).path;
  if (typeof folder !== "string") return null;
  return typeof path === "string" && path !== "." ? `${folder}/${path}` : folder;
};

const Kicker: React.FC<{ status: ApprovalStatus }> = ({ status }) => {
  const label =
    status === "pending"
      ? "Needs your approval"
      : status === "approved"
        ? "Approved"
        : "Rejected";

  const className = cn(
    "text-[12px] font-semibold",
    status === "pending"
      ? "text-amber-600 dark:text-amber-400"
      : status === "approved"
        ? "text-emerald-600 dark:text-emerald-400"
        : "text-red-600 dark:text-red-400",
  );

  const ledClassName = cn(
    "size-1.5 shrink-0 rounded-full",
    status === "pending"
      ? "animate-pulse bg-amber-500 ring-[3px] ring-amber-500/15 motion-reduce:animate-none"
      : status === "approved"
        ? "bg-emerald-500"
        : "bg-red-500",
  );

  return (
    <span className="flex min-w-0 items-center gap-2">
      <span aria-hidden className={ledClassName} />
      <span className={className}>{label}</span>
    </span>
  );
};

/**
 * One approval, two densities. Inline in the ledger it carries the intent, a
 * clamped preview of the request, the folder it touches, and the decision. In
 * the rail it drops the preview so the queue stays scannable.
 */
export const ApprovalCard: React.FC<Props> = ({
  toolCallId,
  toolName,
  input,
  status,
  requestedAt,
  variant = "inline",
}) => {
  const resolve = useApprovalStore((state) => state.resolve);

  const isPending = status === "pending";
  const isDangerous = toolName === "remove_path";
  // The rail is a queue: rows stay compact until you ask to review one.
  const [expanded, setExpanded] = useState(
    variant === "inline" ? isPending : false,
  );
  const [showRequest, setShowRequest] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [prevStatus, setPrevStatus] = useState(status);

  // A decision made anywhere (rail or call site) collapses the card to its
  // stamped row; the pending card opens itself.
  if (prevStatus !== status) {
    setPrevStatus(status);
    setExpanded(status === "pending");
    setSubmitting(false);
  }

  // Reuse the tool's own renderer for the evidence, so the preview matches what
  // the call will do (a write shows its diff, a rename shows its paths).
  const previewBlock: ToolCallBlock = {
    id: toolCallId,
    toolName,
    input,
    state: "executing",
  };
  const resolved = resolveTool(previewBlock);
  const Preview =
    resolved.entry === genericRenderer ? undefined : resolved.entry.Detail;
  const intent = intentOf(resolved);
  const toolLabel = resolved.entry.verb || formatToolName(toolName);
  const folder = pathOf(input);
  const time = timeOf(requestedAt);
  const waiting = useWaitingLabel(requestedAt, isPending);

  const handleResolve = (approved: boolean) => {
    if (!isPending || submitting) return;
    setSubmitting(true);
    resolve(toolCallId, approved);
    setExpanded(false);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!isPending || !(event.metaKey || event.ctrlKey)) return;
    if (event.key === "Enter") {
      event.preventDefault();
      handleResolve(true);
    }
    if (event.key === "Backspace") {
      event.preventDefault();
      handleResolve(false);
    }
  };

  if (variant === "rail") {
    return (
      <div className="rounded-md border border-amber-500/30 bg-amber-500/[0.035] px-2 py-[7px]">
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
          className="flex w-full items-center gap-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <span
            aria-hidden
            className="size-1.5 shrink-0 animate-pulse rounded-full bg-amber-500 ring-[3px] ring-amber-500/15 motion-reduce:animate-none"
          />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[11.5px] font-medium text-foreground/85">
              {intent ?? toolLabel}
            </span>
            <span className="mt-0.5 block truncate font-mono text-[9.5px] text-muted-foreground/50">
              {waiting ?? time ?? toolLabel}
            </span>
          </span>
          <span className="shrink-0 text-[10.5px] font-medium text-amber-600 dark:text-amber-400">
            {expanded ? "Close" : "Review"}
          </span>
        </button>

        {expanded ? (
          <div className="mt-2 border-t border-amber-500/20 pt-2">
            {intent ? (
              <p className="px-0.5 text-[11.5px] leading-snug text-foreground/80">
                {intent}
              </p>
            ) : null}
            <div className="mt-1.5 flex items-center gap-1.5">
              <span className="min-w-0 truncate text-[10.5px] text-muted-foreground/55">
                {folder ? `~/${folder}` : "This session only"}
              </span>
              <div className="ml-auto flex shrink-0 items-center gap-1">
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={submitting}
                  onClick={() => handleResolve(false)}
                  className="h-6 rounded-md px-2 text-[11px] text-muted-foreground hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400"
                >
                  {isDangerous ? "Keep it" : "Reject"}
                </Button>
                <Button
                  size="sm"
                  disabled={submitting}
                  onClick={() => handleResolve(true)}
                  className={cn(
                    "h-6 rounded-md px-2 text-[11px]",
                    isDangerous && "bg-red-600 text-white hover:bg-red-600/90",
                  )}
                >
                  {isDangerous ? "Delete" : "Approve"}
                </Button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    );
  }

  const showEvidence = expanded;
  const showActions = isPending && expanded;

  const containerClassName = cn(
    "overflow-hidden rounded-lg border transition-colors duration-200 outline-none",
    "focus-visible:ring-2 focus-visible:ring-ring/50",
    isPending
      ? "border-amber-500/35 border-l-2 border-l-amber-500 bg-amber-500/[0.045]"
      : status === "approved"
        ? "border-border/50 border-l-2 border-l-emerald-500 bg-muted/20"
        : "border-border/50 border-l-2 border-l-red-500 bg-muted/20",
    "my-1.5",
  );

  const headerClassName = cn(
    "flex w-full items-center gap-2 px-2.5 text-left",
    expanded ? "pt-2" : "h-8",
  );

  const chipClassName = cn(
    "shrink-0 rounded border border-border/60 px-1.5 py-px",
    "font-mono text-[9.5px] text-muted-foreground/60",
  );

  const intentClassName = cn(
    "px-2.5 pt-1.5 text-[12.5px] leading-snug text-foreground/90",
  );

  const evidenceClassName = cn(
    "mx-2.5 mt-2 overflow-hidden rounded-md border border-border/50 bg-foreground/[0.03] px-2.5 py-2",
  );

  return (
    <div
      role="group"
      aria-label={`Approval for ${formatToolName(toolName)}`}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      className={containerClassName}
    >
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
          className={headerClassName}
        >
          <Kicker status={status} />
          <span className={chipClassName}>{toolLabel}</span>
          {time ? (
            <span className="ml-auto shrink-0 font-mono text-[9.5px] text-muted-foreground/50">
              {time}
            </span>
          ) : null}
          <ChevronDown
            strokeWidth={2}
            className={cn(
              "size-3.5 shrink-0 text-muted-foreground/40 transition-transform",
              !expanded && "-rotate-90",
            )}
          />
        </button>
      </div>

      {expanded ? (
        <div className="flex flex-col gap-2 pb-2.5 pt-1.5">
          {intent ? <p className={intentClassName}>{intent}</p> : null}

          {showEvidence && input !== undefined ? (
            <div className={evidenceClassName}>
              {Preview ? (
                <Preview
                  block={previewBlock}
                  input={resolved.input}
                  output={resolved.output}
                />
              ) : !showRequest ? (
                <p className="text-[11.5px] text-muted-foreground/60">
                  This request has no preview.
                </p>
              ) : null}

              <div className="mt-1.5 flex items-center justify-between border-t border-border/40 pt-1.5">
                <span className="text-[10.5px] text-muted-foreground/50">
                  {isPending ? "Nothing runs until you approve." : "Request"}
                </span>
                <button
                  type="button"
                  onClick={() => setShowRequest((value) => !value)}
                  className="text-[10.5px] font-medium text-muted-foreground/60 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
                >
                  {showRequest ? "Hide request" : "Show full request"}
                </button>
              </div>

              {showRequest ? (
                <pre className="mt-1.5 max-h-48 overflow-auto font-mono text-[10px] leading-relaxed break-words whitespace-pre-wrap text-foreground/60">
                  {formatInput(input)}
                </pre>
              ) : null}
            </div>
          ) : null}

          {showActions ? (
            <div className="flex items-center gap-2 px-2.5">
              {folder ? (
                <span className="flex min-w-0 items-center gap-1.5 font-mono text-[10px] text-muted-foreground/50">
                  <FolderClosed className="size-3 shrink-0" />
                  <span className="truncate">~/{folder}</span>
                </span>
              ) : (
                <span className="flex items-center gap-1.5 text-[10px] text-muted-foreground/50">
                  <ShieldCheck className="size-3 shrink-0" />
                  This session only
                </span>
              )}

              <div className="ml-auto flex shrink-0 items-center gap-1.5">
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={submitting}
                  onClick={() => handleResolve(false)}
                  className="h-6 rounded-md px-2.5 text-[11.5px] text-muted-foreground hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400"
                >
                  {isDangerous ? "Keep it" : "Reject"}
                  <kbd className="ml-1 font-mono text-[9px] opacity-50">Ctrl+Backspace</kbd>
                </Button>
                <Button
                  size="sm"
                  disabled={submitting}
                  onClick={() => handleResolve(true)}
                  className={cn(
                    "h-6 rounded-md px-2.5 text-[11.5px]",
                    isDangerous && "bg-red-600 text-white hover:bg-red-600/90",
                  )}
                >
                  {isDangerous ? "Delete" : "Approve"}
                  <kbd className="ml-1 font-mono text-[9px] opacity-70">Ctrl+Enter</kbd>
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
};

import { useEffect, useState } from "react";
import { ChevronDown, ChevronRight, FolderClosed, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatToolName } from "@/components/chat/messages/tools/shared";
import { resolveTool } from "@/components/chat/messages/tools/registry";
import { genericRenderer } from "@/components/chat/messages/tools/renderers/generic";
import { intentOf, ledgerLineOf } from "@/components/chat/messages/tools/ledger-line";
import type { ToolCallBlock } from "@/lib/store/session/types";
import { respondToApproval } from "@/lib/ai/chat/session-chat";
import type { ApprovalStatus } from "@/lib/store/use-approval-store";

interface Props {
  toolCallId: string;
  sessionId: string;
  approvalId: string;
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
    "text-xs font-semibold",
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
      <span className={cn(className, "truncate")}>{label}</span>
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
  sessionId,
  approvalId,
  toolName,
  input,
  status,
  requestedAt,
  variant = "inline",
}) => {
  const isPending = status === "pending";
  const isDangerous = toolName === "remove_path";
  // Both surfaces start compact: a pending approval is a row you open when you
  // want to review it, not a wall of diff.
  const [expanded, setExpanded] = useState(false);
  const [showRequest, setShowRequest] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [prevStatus, setPrevStatus] = useState(status);

  // A decision made anywhere (rail or call site) collapses the card to its
  // stamped row; a fresh pending card stays collapsed too.
  if (prevStatus !== status) {
    setPrevStatus(status);
    setExpanded(false);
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
    respondToApproval(sessionId, approvalId, approved);
    setExpanded(false);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!isPending || !expanded || !(event.metaKey || event.ctrlKey)) return;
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
    const line = ledgerLineOf(resolved);
    const title =
      [line?.verb, line?.object].filter(Boolean).join(" ") ||
      intent ||
      toolLabel;
    // The request title already carries the verb and object; only show the
    // intent sentence when it adds something the row does not.
    const description =
      intent && !intent.toLowerCase().startsWith(title.toLowerCase())
        ? intent
        : null;

    return (
      <div className="-mx-1.5 min-w-0 rounded-md">
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
          className={cn(
            "flex w-full min-w-0 items-center gap-2 rounded-md px-1.5 py-[7px] text-left outline-none transition-colors",
            "hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/50",
          )}
        >
          <span className="min-w-0 flex-1 truncate text-xs font-medium text-foreground/85">
            {title}
          </span>
          {waiting ?? time ? (
            <span className="shrink-0 font-mono text-3xs text-muted-foreground/50">
              {waiting ?? time}
            </span>
          ) : null}
          <ChevronRight
            strokeWidth={2}
            className={cn(
              "size-3.5 shrink-0 text-muted-foreground/40 transition-transform",
              expanded && "rotate-90",
            )}
          />
        </button>

        {expanded ? (
          <div className="min-w-0 px-1.5 pb-2">
            {description ? (
              <p className="text-xs leading-snug text-foreground/60">
                {description}
              </p>
            ) : null}

            {input !== undefined ? (
              <div className="mt-2">
                {Preview ? (
                  <Preview
                    block={previewBlock}
                    input={resolved.input}
                    output={resolved.output}
                  />
                ) : !showRequest ? (
                  <p className="text-xs text-muted-foreground/60">
                    This request has no preview.
                  </p>
                ) : null}

                <button
                  type="button"
                  onClick={() => setShowRequest((value) => !value)}
                  className="mt-1 ml-auto block text-2xs font-medium text-muted-foreground/55 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
                >
                  {showRequest ? "Hide request" : "Show full request"}
                </button>

                {showRequest ? (
                  <pre className="mt-1.5 max-h-48 overflow-auto rounded-md bg-foreground/[0.03] p-2 font-mono text-2xs leading-relaxed break-words whitespace-pre-wrap text-foreground/60">
                    {formatInput(input)}
                  </pre>
                ) : null}
              </div>
            ) : null}

            <div className="mt-2 flex items-center gap-1.5">
              {folder ? (
                <span className="flex min-w-0 items-center gap-1.5 font-mono text-2xs text-muted-foreground/50">
                  <FolderClosed className="size-3 shrink-0" />
                  <span className="truncate">~/{folder}</span>
                </span>
              ) : (
                <span className="flex items-center gap-1.5 text-2xs text-muted-foreground/50">
                  <ShieldCheck className="size-3 shrink-0" />
                  This session only
                </span>
              )}

              <div className="ml-auto flex shrink-0 items-center gap-1">
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={submitting}
                  onClick={() => handleResolve(false)}
                  className="h-6 rounded-md px-2 text-2xs text-muted-foreground hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400"
                >
                  {isDangerous ? "Keep it" : "Reject"}
                </Button>
                <Button
                  size="sm"
                  disabled={submitting}
                  onClick={() => handleResolve(true)}
                  className={cn(
                    "h-6 rounded-md px-2 text-2xs",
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
    "min-w-0 overflow-hidden rounded-md transition-colors duration-200 outline-none",
    "focus-visible:ring-2 focus-visible:ring-ring/50",
    isPending
      ? "bg-amber-500/[0.045]"
      : status === "approved"
        ? "bg-emerald-500/[0.04]"
        : "bg-red-500/[0.04]",
    "my-1.5",
  );

  const headerClassName = cn(
    "flex w-full min-w-0 items-center gap-2 px-2.5 text-left",
    expanded ? "pt-2" : "h-8",
  );

  const intentClassName = cn(
    "px-2.5 pt-1.5 text-xs leading-snug text-foreground/90",
  );

  const evidenceClassName = cn("px-2.5");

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
          <span className="ml-auto flex min-w-0 shrink-0 items-center gap-2">
            {time ? (
              <span className="hidden shrink-0 font-mono text-3xs text-muted-foreground/50 @min-[18rem]:inline">
                {time}
              </span>
            ) : null}
            {isPending && !expanded ? (
              <span className="shrink-0 text-2xs font-medium text-amber-600 dark:text-amber-400">
                Review
              </span>
            ) : null}
          </span>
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
                <p className="text-xs text-muted-foreground/60">
                  This request has no preview.
                </p>
              ) : null}

              <button
                type="button"
                onClick={() => setShowRequest((value) => !value)}
                className="mt-1 ml-auto block text-2xs font-medium text-muted-foreground/55 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                {showRequest ? "Hide request" : "Show full request"}
              </button>

              {showRequest ? (
                <pre className="mt-1.5 max-h-48 overflow-auto rounded-md bg-foreground/[0.03] p-2 font-mono text-2xs leading-relaxed break-words whitespace-pre-wrap text-foreground/60">
                  {formatInput(input)}
                </pre>
              ) : null}
            </div>
          ) : null}

          {showActions ? (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 px-2.5">
              {folder ? (
                <span className="flex min-w-0 items-center gap-1.5 font-mono text-2xs text-muted-foreground/50">
                  <FolderClosed className="size-3 shrink-0" />
                  <span className="truncate">~/{folder}</span>
                </span>
              ) : (
                <span className="flex items-center gap-1.5 text-2xs text-muted-foreground/50">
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
                  className="h-6 rounded-md px-2.5 text-xs text-muted-foreground hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400"
                >
                  {isDangerous ? "Keep it" : "Reject"}
                  <kbd className="ml-1 hidden font-mono text-3xs opacity-50 @min-[24rem]:inline">
                    Ctrl+Backspace
                  </kbd>
                </Button>
                <Button
                  size="sm"
                  disabled={submitting}
                  onClick={() => handleResolve(true)}
                  className={cn(
                    "h-6 rounded-md px-2.5 text-xs",
                    isDangerous && "bg-red-600 text-white hover:bg-red-600/90",
                  )}
                >
                  {isDangerous ? "Delete" : "Approve"}
                  <kbd className="ml-1 hidden font-mono text-3xs opacity-70 @max-[24rem]:hidden @min-[24rem]:inline">
                    Ctrl+Enter
                  </kbd>
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
};

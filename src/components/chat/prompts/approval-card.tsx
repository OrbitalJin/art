import { useEffect, useState } from "react";
import { ChevronRightIcon, FolderClosed, ShieldCheck } from "lucide-react";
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
  const [now, setNow] = useState<number | null>(() =>
    live ? Date.now() : null,
  );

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
      <div className="min-w-0 overflow-hidden rounded-md border border-border bg-transparent">
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
          className={cn(
            "flex w-full min-w-0 items-center gap-2 px-2 py-1.5 text-left outline-none transition-colors",
            "hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring/50",
          )}
        >
          <ShieldCheck className="size-3 shrink-0 text-amber-600 dark:text-amber-400" />
          <span className="flex min-w-0 flex-1 flex-col gap-px">
            <span className="truncate text-xs font-normal text-foreground">
              {title}
            </span>
            {waiting ?? time ? (
              <span className="font-mono text-3xs text-content-tertiary">
                {waiting ?? time}
              </span>
            ) : null}
          </span>
          <span className="shrink-0 text-[11px] font-normal text-amber-600 dark:text-amber-400">
            {expanded ? "Close" : "Review"}
          </span>
        </button>

        {expanded ? (
          <div className="min-w-0 border-t border-border px-2 py-2">
            {description ? (
              <p className="text-[11px] leading-snug text-foreground">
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
                  <p className="text-[11px] text-content-secondary">
                    This request has no preview.
                  </p>
                ) : null}

                <button
                  type="button"
                  onClick={() => setShowRequest((value) => !value)}
                  className="mt-1 ml-auto block text-2xs font-medium text-content-secondary outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
                >
                  {showRequest ? "Hide request" : "Show full request"}
                </button>

                {showRequest ? (
                  <pre className="mt-1.5 max-h-48 overflow-auto rounded-md bg-muted p-2 font-mono text-2xs leading-relaxed break-words whitespace-pre-wrap text-content-secondary">
                    {formatInput(input)}
                  </pre>
                ) : null}
              </div>
            ) : null}

            <div className="mt-2 flex items-center gap-1.5">
              {folder ? (
                <span className="flex min-w-0 items-center gap-1.5 font-mono text-2xs text-content-secondary">
                  <FolderClosed className="size-3 shrink-0" />
                  <span className="truncate">~/{folder}</span>
                </span>
              ) : (
                <span className="flex items-center gap-1.5 text-2xs text-content-secondary">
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
                  className="h-6 rounded-md px-2 text-2xs text-content-secondary hover:bg-destructive/10 hover:text-destructive"
                >
                  {isDangerous ? "Keep it" : "Reject"}
                </Button>
                <Button
                  size="sm"
                  disabled={submitting}
                  onClick={() => handleResolve(true)}
                  className={cn(
                    "h-6 rounded-md px-2 text-2xs",
                    isDangerous && "bg-destructive text-destructive-foreground hover:brightness-110",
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

  const statusLabel =
    status === "pending"
      ? "Needs your approval"
      : status === "approved"
        ? "Approved"
        : "Rejected";
  const statusColor =
    status === "pending"
      ? "text-amber-600 dark:text-amber-400"
      : status === "approved"
        ? "text-emerald-600 dark:text-emerald-400"
        : "text-red-600 dark:text-red-400";
  const metaLabel = isPending ? (waiting ?? time) : time;

  return (
    <div
      role="group"
      aria-label={`Approval for ${formatToolName(toolName)}`}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      data-slot="approval"
      className="min-w-0 rounded-md pb-2 pt-px outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/50"
    >
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded((value) => !value)}
        className={cn(
          "group/appr flex w-full min-w-0 items-center gap-2 rounded-md border-0 bg-transparent p-0 py-1 text-left font-normal outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
          "text-[0.8125rem] leading-[1.35] tracking-[-0.006em]",
          statusColor,
        )}
      >
        <span className="min-w-0 flex-1 truncate">{statusLabel}</span>
        <span className="flex shrink-0 items-center gap-2">
          {metaLabel ? (
            <span className="whitespace-nowrap font-mono text-[0.85em] tracking-normal text-content-tertiary tabular-nums">
              {metaLabel}
            </span>
          ) : null}
          <ChevronRightIcon
            aria-hidden="true"
            className="size-[0.9em] shrink-0 text-content-tertiary transition-transform duration-200 group-aria-expanded/appr:rotate-90 motion-reduce:transition-none"
          />
        </span>
      </button>

      {expanded ? (
        <div className="flex min-w-0 flex-col gap-2 pb-1 pt-1">
          {intent ? (
            <p className="m-0 text-[0.8125rem] leading-[1.55] tracking-[-0.006em] text-foreground">
              {intent}
            </p>
          ) : null}

          {showEvidence && input !== undefined ? (
            <div className="min-w-0">
              {Preview ? (
                <Preview
                  block={previewBlock}
                  input={resolved.input}
                  output={resolved.output}
                />
              ) : !showRequest ? (
                <p className="text-xs text-content-secondary">
                  This request has no preview.
                </p>
              ) : null}

              <button
                type="button"
                onClick={() => setShowRequest((value) => !value)}
                className="mt-1 ml-auto block text-[0.6875rem] font-normal text-content-tertiary outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                {showRequest ? "Hide request" : "Show full request"}
              </button>

              {showRequest ? (
                <pre className="mt-1.5 max-h-48 overflow-auto rounded-md bg-muted p-2 font-mono text-2xs leading-relaxed break-words whitespace-pre-wrap text-content-secondary">
                  {formatInput(input)}
                </pre>
              ) : null}
            </div>
          ) : null}

          {showActions ? (
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
              {folder ? (
                <span className="flex min-w-0 items-center gap-1.5 font-mono text-[0.6875rem] text-content-tertiary">
                  <FolderClosed className="size-3 shrink-0" />
                  <span className="truncate">~/{folder}</span>
                </span>
              ) : (
                <span className="flex items-center gap-1.5 text-[0.6875rem] text-content-tertiary">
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
                  className="h-6 rounded-[5px] px-2 text-xs font-normal text-content-secondary hover:bg-destructive/10 hover:text-destructive"
                >
                  {isDangerous ? "Keep it" : "Reject"}
                </Button>
                <Button
                  size="sm"
                  disabled={submitting}
                  onClick={() => handleResolve(true)}
                  className={cn(
                    "h-6 rounded-[5px] px-2 text-xs font-normal",
                    isDangerous &&
                      "bg-destructive text-destructive-foreground hover:brightness-110",
                  )}
                >
                  {isDangerous ? "Delete" : "Approve"}
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
};

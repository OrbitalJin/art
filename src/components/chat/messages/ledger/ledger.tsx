import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { useApprovalStore } from "@/lib/store/use-approval-store";
import { useSessionIndex } from "@/lib/store/session/index-store";
import type { ResolvedTool } from "@/components/chat/messages/tools/registry";
import {
  consequenceOf,
  ledgerLineOf,
} from "@/components/chat/messages/tools/ledger-line";
import { RawToolBody } from "@/components/chat/messages/tools/renderers/generic";
import type { ToolConsequence } from "@/components/chat/messages/tools/types";
import type { ToolCallBlock } from "@/lib/store/session/types";
import { ApprovalCard } from "@/components/chat/prompts/approval-card";

const formatElapsed = (ms: number): string => {
  const seconds = Math.max(1, Math.round(ms / 1000));
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return rest > 0 ? `${minutes}m ${rest}s` : `${minutes}m`;
};

/**
 * Elapsed time for a run. It only starts counting while the run is live, so a
 * run loaded from disk (which was never observed) reports no duration instead
 * of a fake one, and the last tick stays as the frozen total.
 */
const useElapsed = (live: boolean): number | null => {
  const startRef = useRef<number | null>(null);
  const [seconds, setSeconds] = useState<number | null>(null);

  useEffect(() => {
    if (!live) return;
    startRef.current = Date.now();
    const timer = window.setInterval(() => {
      const started = startRef.current;
      if (started !== null) {
        setSeconds(Math.round((Date.now() - started) / 1000));
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [live]);

  return seconds === null ? null : seconds * 1000;
};

const nodeClassName = (
  consequence: ToolConsequence,
  state: ToolCallBlock["state"],
  pending: boolean,
  danger: boolean,
): string => {
  if (pending) {
    return "border-amber-500 bg-background ring-4 ring-amber-500/10";
  }
  if (state === "executing") {
    return "border-emerald-500 bg-emerald-500 ring-4 ring-emerald-500/10 animate-pulse motion-reduce:animate-none";
  }
  if (state === "error") return "border-red-500 bg-red-500";
  if (danger) return "border-red-500 bg-background";
  if (consequence === "write") return "border-foreground bg-foreground";
  return "border-muted-foreground bg-background";
};

const LedgerRow: React.FC<{ resolved: ResolvedTool }> = ({ resolved }) => {
  const { entry, block, input, output } = resolved;
  const activeId = useSessionIndex((state) => state.activeId);
  const request = useApprovalStore((state) => state.pending[block.id]);
  const approval = block.approval;
  const [open, setOpen] = useState(false);

  const line = ledgerLineOf(resolved);
  if (!line) return null;

  const pending = approval?.status === "pending";
  const consequence = consequenceOf(entry);
  const hasDetail = block.input !== undefined || block.output !== undefined;
  const Detail = entry.Detail;

  const outcome = pending ? "waiting" : line.outcome;
  const outcomeClassName = cn(
    "ml-auto shrink-0 font-mono text-2xs",
    pending
      ? "text-amber-600 dark:text-amber-400"
      : block.state === "error"
        ? "text-red-600 dark:text-red-400"
        : line.outcome?.startsWith("+")
          ? "text-emerald-500"
          : "text-content-secondary",
  );

  const rowClassName = cn(
    "group/row relative flex h-7 w-full items-center gap-2 rounded-md pr-1.5 text-left",
    "outline-none transition-colors",
    hasDetail ? "cursor-pointer" : "cursor-default",
    "focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/50",
  );

  return (
    <div data-slot="ledger-row" className="relative">
      <button
        type="button"
        aria-expanded={hasDetail ? open : undefined}
        disabled={!hasDetail}
        onClick={() => setOpen((value) => !value)}
        className={rowClassName}
      >
        <span
          aria-hidden
          data-slot="ledger-node"
          className={cn(
            "absolute -left-[18px] top-1/2 size-2 -translate-y-1/2 rounded-full border",
            nodeClassName(consequence, block.state, pending, Boolean(entry.danger)),
          )}
        />
        <span className="w-[50px] shrink-0 pl-1 text-xs font-medium text-foreground">
          <span className={cn(pending && "text-amber-600 dark:text-amber-400")}>
            {line.verb}
          </span>
        </span>
        <span className="min-w-0 truncate font-mono text-2xs text-content-secondary">
          {line.object}
        </span>
        {outcome ? <span className={outcomeClassName}>{outcome}</span> : null}
      </button>

      {open && hasDetail && (
        <div className="px-1 pb-2 pt-1">
          {block.state === "error" || !Detail ? (
            <RawToolBody block={block} />
          ) : (
            <Detail block={block} input={input} output={output} />
          )}
        </div>
      )}

      {approval?.status === "pending" ? (
        <ApprovalCard
          toolCallId={block.id}
          sessionId={request?.sessionId ?? activeId ?? ""}
          approvalId={approval.id}
          toolName={block.toolName}
          input={block.input}
          status={approval.status}
          requestedAt={request?.requestedAt}
        />
      ) : null}
    </div>
  );
};

/**
 * A run of calls as one block with a spine. The header states what the run did
 * and lets a read-only run collapse; rows carry the consequence in their node,
 * so a read and a rename never look alike. Approvals render at their call site.
 */
export const Ledger: React.FC<{ run: ResolvedTool[] }> = ({ run }) => {
  const rows = useMemo(
    () => run.filter((resolved) => ledgerLineOf(resolved) !== null),
    [run],
  );

  const pending = rows.filter(
    (resolved) => resolved.block.approval?.status === "pending",
  ).length;
  const executing = rows.filter(
    (resolved) => resolved.block.state === "executing",
  ).length;
  const errors = rows.filter(
    (resolved) => resolved.block.state === "error",
  ).length;

  const changed = useMemo(() => {
    const objects = new Set<string>();
    for (const resolved of rows) {
      if (consequenceOf(resolved.entry) !== "write") continue;
      if (resolved.block.state !== "result") continue;
      const object = ledgerLineOf(resolved)?.object;
      if (object) objects.add(object);
    }
    return objects.size;
  }, [rows]);

  const live = executing > 0 || pending > 0;
  const elapsed = useElapsed(live);
  const [manual, setManual] = useState<boolean | null>(null);

  if (rows.length === 0) return null;

  const hasWrite = rows.some(
    (resolved) => consequenceOf(resolved.entry) === "write",
  );
  const open = manual ?? (live || hasWrite);

  const step = Math.max(
    1,
    Math.min(
      rows.length,
      rows.findIndex(
        (resolved) =>
          resolved.block.state === "executing" ||
          resolved.block.approval?.status === "pending",
      ) + 1,
    ),
  );

  const steps = rows.length;
  const title = live
    ? `Working${elapsed !== null && elapsed > 0 ? ` for ${formatElapsed(elapsed)}` : ""}`
    : elapsed !== null
      ? `Worked for ${formatElapsed(elapsed)}`
      : `${steps} ${steps === 1 ? "step" : "steps"}`;

  const meta: { text: string; tone?: "error" }[] = [];
  if (live) meta.push({ text: `step ${step} of ${steps}` });
  else if (elapsed !== null)
    meta.push({ text: `${steps} ${steps === 1 ? "step" : "steps"}` });
  if (changed > 0)
    meta.push({
      text: `${changed} ${changed === 1 ? "file" : "files"} changed`,
    });
  if (errors > 0) meta.push({ text: `${errors} failed`, tone: "error" });

  if (rows.length === 1) {
    return (
      <section data-slot="ledger" className="flex flex-col pl-1.5">
        <div data-slot="ledger-body" className="relative pl-[18px]">
          <span
            aria-hidden
            data-slot="ledger-spine"
            className="absolute bottom-2 left-[3.5px] top-2 w-px bg-border"
          />
          <LedgerRow resolved={rows[0]} />
        </div>
      </section>
    );
  }

  const ledClassName = cn(
    "size-2 shrink-0 rounded-full",
    pending > 0
      ? "bg-amber-500 ring-[3px] ring-amber-500/15"
      : errors > 0
        ? "bg-red-500"
        : live
          ? "animate-pulse bg-emerald-500 motion-reduce:animate-none"
          : "bg-muted-foreground/40",
  );

  const chevronClassName = cn(
    "ml-auto size-3.5 shrink-0 text-content-secondary transition-transform duration-150",
    !open && "-rotate-90",
  );

  return (
    <section data-slot="ledger" className="flex flex-col pl-1.5">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setManual(!open)}
        className={cn(
          "flex h-[22px] w-full min-w-0 cursor-pointer items-center gap-2 rounded-sm text-left",
          "outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/50",
        )}
      >
        <span aria-hidden className={cn(ledClassName, "shrink-0")} />
        <span className="min-w-0 truncate text-xs font-medium text-foreground">
          {title}
        </span>
        <span className="hidden min-w-0 items-center gap-2 @min-[18rem]:flex">
          {meta.map((entry) => (
            <span key={entry.text} className="flex shrink-0 items-center gap-2">
              <span aria-hidden className="h-2.5 w-px bg-border" />
              <span
                className={cn(
                  "font-mono text-2xs",
                  entry.tone === "error"
                    ? "text-red-500"
                    : "text-content-secondary",
                )}
              >
                {entry.text}
              </span>
            </span>
          ))}
        </span>
        <ChevronDown strokeWidth={2} className={chevronClassName} />
      </button>

      {open && (
        <div data-slot="ledger-body" className="relative mt-1 pl-[18px]">
          <span
            aria-hidden
            data-slot="ledger-spine"
            className="absolute bottom-2 left-[3.5px] top-2 w-px bg-border"
          />
          {rows.map((resolved) => (
            <LedgerRow key={resolved.block.id} resolved={resolved} />
          ))}
        </div>
      )}
    </section>
  );
};

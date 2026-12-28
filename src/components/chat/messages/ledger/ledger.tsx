import { Fragment, useMemo, useState } from "react";
import { ChevronRightIcon } from "lucide-react";
import { formatElapsed, useElapsed } from "@/hooks/use-elapsed";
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

const nodeClassName = (
  consequence: ToolConsequence,
  state: ToolCallBlock["state"],
  pending: boolean,
  danger: boolean,
): string => {
  if (pending) {
    return "border-amber-500 bg-background ring-[3px] ring-amber-500/15";
  }
  if (state === "executing") {
    return "border-primary bg-primary ring-[3px] ring-primary/15";
  }
  if (state === "error") return "border-red-500 bg-red-500";
  if (danger) return "border-red-500 bg-background";
  if (consequence === "write") return "border-foreground bg-foreground";
  return "border-content-tertiary bg-background";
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
  const failed = block.state === "error";

  const outcomeClassName = cn(
    "ml-auto shrink-0 whitespace-nowrap pl-2 font-mono text-[0.85em] tracking-normal tabular-nums",
    pending
      ? "text-amber-600 dark:text-amber-400"
      : failed
        ? "text-red-600 dark:text-red-400"
        : line.outcome?.startsWith("+")
          ? "text-emerald-600 dark:text-emerald-400"
          : "text-content-tertiary",
  );

  return (
    <div
      data-slot="ledger-row"
      data-state={pending ? "pending" : block.state}
      className="relative min-w-0"
    >
      {pending ? (
        <span
          aria-hidden
          className="absolute bottom-2 left-[-19px] top-[12.5px] w-px bg-amber-500/50"
        />
      ) : null}
      <span
        aria-hidden
        data-slot="ledger-node"
        className={cn(
          "absolute -left-[21.5px] top-[12.5px] size-[5px] -translate-y-1/2 rounded-full border",
          nodeClassName(consequence, block.state, pending, Boolean(entry.danger)),
        )}
      />
      <button
        type="button"
        aria-expanded={hasDetail ? open : undefined}
        disabled={!hasDetail}
        onClick={() => setOpen((value) => !value)}
        className={cn(
          "group/row flex h-[25px] w-full min-w-0 items-center gap-2 rounded-[4px] border-0 bg-transparent p-0 pr-0.5 text-left text-[0.8125rem] font-normal leading-[1.35] outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/50",
          hasDetail ? "cursor-pointer" : "cursor-default",
        )}
      >
        <span className="w-[3.7em] shrink-0 whitespace-nowrap text-[0.8125rem] font-normal leading-[1.35] tracking-[-0.006em] text-foreground">
          {line.verb}
        </span>
        <span
          className={cn(
            "min-w-0 truncate font-mono text-[0.92em] leading-[1.35] tracking-[-0.01em] text-content-secondary",
            hasDetail && "group-hover/row:text-foreground",
          )}
        >
          {line.object}
        </span>
        {outcome ? <span className={outcomeClassName}>{outcome}</span> : null}
        {hasDetail ? (
          <ChevronRightIcon
            aria-hidden="true"
            className="size-[0.8em] shrink-0 text-content-tertiary transition-transform duration-200 group-aria-expanded/row:rotate-90 motion-reduce:transition-none"
          />
        ) : null}
      </button>

      {open && hasDetail ? (
        <div className="min-w-0 pb-2.5 pt-0.5">
          {block.state === "error" || !Detail ? (
            <RawToolBody block={block} />
          ) : (
            <Detail block={block} input={input} output={output} />
          )}
        </div>
      ) : null}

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
 * A run of calls as one quiet trace: a header row (live glyph + timer while
 * running, plain text once settled), then a hairline spine with consequence
 * nodes. Approvals continue the pending node's hairline as its own inline flow.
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
  const open = manual ?? (live || hasWrite || rows.length === 1);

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
  const stepWord = steps === 1 ? "step" : "steps";
  const timerText = live
    ? elapsed === null
      ? "0s"
      : formatElapsed(elapsed)
    : elapsed !== null
      ? formatElapsed(elapsed)
      : null;
  const title = live
    ? "Working"
    : elapsed !== null
      ? "Worked for"
      : `${steps} ${stepWord}`;

  const meta: { text: string; tone?: "error" }[] = [];
  if (live) meta.push({ text: `step ${step} of ${steps}` });
  else if (elapsed !== null) meta.push({ text: `${steps} ${stepWord}` });
  if (changed > 0) {
    meta.push({
      text: `${changed} ${changed === 1 ? "file" : "files"} changed`,
    });
  }
  if (errors > 0) meta.push({ text: `${errors} failed`, tone: "error" });

  return (
    <section data-slot="ledger" className="flex min-w-0 flex-col">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setManual(!open)}
        className="group/ledger flex w-fit max-w-full cursor-pointer items-center gap-[0.5em] rounded-md border-0 bg-transparent py-[0.15em] pr-[0.35em] pl-0 text-left text-[0.8125rem] font-normal leading-[1.35] outline-none transition-colors focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-ring/50"
      >
        <span className="flex min-w-0 items-baseline gap-[0.38em] whitespace-nowrap text-[0.8125rem] leading-[1.35] tracking-[-0.006em] text-content-secondary group-hover/ledger:text-foreground">
          <span>{title}</span>
          {live ? (
            <span aria-hidden="true" className="text-content-tertiary">
              ·
            </span>
          ) : null}
          {timerText !== null ? (
            <span className="font-mono text-[0.85em] tracking-normal text-content-tertiary tabular-nums">
              {timerText}
            </span>
          ) : null}
          {meta.map((entry) => (
            <Fragment key={entry.text}>
              <span aria-hidden="true" className="text-content-tertiary">
                ·
              </span>
              <span
                className={cn(
                  "font-mono text-[0.85em] tracking-normal tabular-nums",
                  entry.tone === "error"
                    ? "text-red-600 dark:text-red-400"
                    : "text-content-tertiary",
                )}
              >
                {entry.text}
              </span>
            </Fragment>
          ))}
        </span>
        <ChevronRightIcon
          aria-hidden="true"
          className="size-[0.9em] shrink-0 text-content-tertiary transition-transform duration-200 group-aria-expanded/ledger:rotate-90 motion-reduce:transition-none"
        />
      </button>

      {open ? (
        <div
          data-slot="ledger-body"
          className="relative mt-[0.18em] flex min-w-0 flex-col pl-[26px]"
        >
          <span
            aria-hidden
            data-slot="ledger-spine"
            className="absolute bottom-[0.85em] left-[7px] top-[11px] w-px bg-border"
          />
          {rows.map((resolved) => (
            <LedgerRow key={resolved.block.id} resolved={resolved} />
          ))}
        </div>
      ) : null}
    </section>
  );
};

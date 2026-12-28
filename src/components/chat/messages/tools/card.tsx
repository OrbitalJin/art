import { useState, type FC } from "react";
import { ChevronRightIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { surfaceTitle } from "./presentation";
import type { ResolvedTool } from "./registry";

/**
 * A tool result as a trace fold: one quiet row (icon, title, renderer summary,
 * chevron) that opens into a hairline rail. Rich result bodies (tables, images,
 * previews) keep their own surfaces inside the rail.
 */
export const ToolCard: FC<{ resolved: ResolvedTool }> = ({ resolved }) => {
  const { entry, block, input, output } = resolved;
  const Detail = entry.Detail;
  const Summary = entry.Summary;
  const Icon = entry.icon;

  const [open, setOpen] = useState(false);

  const body = Detail ? (
    <Detail block={block} input={input} output={output} />
  ) : null;
  const expanded = Boolean(body && open);

  return (
    <section data-slot="tool-result" className="flex min-w-0 flex-col">
      <button
        type="button"
        aria-expanded={body ? open : undefined}
        disabled={!body}
        onClick={body ? () => setOpen((value) => !value) : undefined}
        className={cn(
          "group/result flex w-fit max-w-full min-w-0 items-center gap-[0.5em] rounded-md border-0 bg-transparent py-[0.15em] pr-[0.35em] pl-0 text-left text-[0.8125rem] font-normal leading-[1.35] outline-none transition-colors focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-ring/50",
          body ? "cursor-pointer" : "cursor-default",
        )}
      >
        <Icon
          strokeWidth={1.75}
          className={cn(
            "size-[1.08em] shrink-0 text-content-secondary",
            body && "transition-colors group-hover/result:text-foreground",
          )}
        />
        <span
          className={cn(
            "min-w-0 truncate text-[0.8125rem] leading-[1.35] tracking-[-0.006em] text-content-secondary",
            body && "transition-colors group-hover/result:text-foreground",
          )}
        >
          {surfaceTitle(block, entry)}
        </span>
        {Summary ? (
          <span className="flex min-w-0 shrink-0 items-center gap-1.5">
            <Summary block={block} input={input} output={output} />
          </span>
        ) : null}
        {body ? (
          <ChevronRightIcon
            aria-hidden="true"
            className="size-[0.9em] shrink-0 text-content-tertiary transition-transform duration-200 group-aria-expanded/result:rotate-90 motion-reduce:transition-none"
          />
        ) : null}
      </button>

      {expanded ? (
        <div className="mt-[0.45em] min-w-0 border-l border-border pb-0.5 pl-[0.9em]">
          {body}
        </div>
      ) : null}
    </section>
  );
};

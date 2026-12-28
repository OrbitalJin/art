import { useState } from "react";
import { Collapsible } from "@base-ui/react/collapsible";
import { ChevronRightIcon } from "lucide-react";
import { ThinkingMark, type ThinkingMarkVariant } from "./thinking-mark";
import { formatElapsed, useElapsed } from "@/hooks/use-elapsed";

interface ThinkingSectionProps {
  reasoning: string;
  status: "streaming" | "done";
}

// One constellation per thought, picked when the fold mounts and held for its
// lifetime so the mark never switches under the reader.
const MARK_VARIANTS: readonly ThinkingMarkVariant[] = [
  "relay",
  "morph",
  "orbit",
  "trace",
];

const pickMarkVariant = (): ThinkingMarkVariant =>
  MARK_VARIANTS[Math.floor(Math.random() * MARK_VARIANTS.length)];

export const ThinkingSection: React.FC<ThinkingSectionProps> = ({
  reasoning,
  status,
}) => {
  const [open, setOpen] = useState(false);
  const [markVariant] = useState<ThinkingMarkVariant>(pickMarkVariant);
  const isStreaming = status === "streaming";
  const elapsed = useElapsed(isStreaming);
  const elapsedLabel = elapsed === null ? null : formatElapsed(elapsed);

  return (
    <Collapsible.Root
      open={open}
      onOpenChange={setOpen}
      data-slot="thinking"
      data-status={status}
      className="mb-2 flex min-w-0 flex-col text-[0.8125rem]"
    >
      <Collapsible.Trigger className="group/think flex w-fit max-w-full cursor-pointer items-center gap-[0.5em] rounded-md border-0 bg-transparent py-[0.15em] pr-[0.35em] pl-0 text-left text-content-secondary outline-none transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-ring/50">
        {isStreaming && <ThinkingMark variant={markVariant} live />}
        <span className="flex min-w-0 items-baseline gap-[0.38em] leading-[1.35] whitespace-nowrap text-content-secondary transition-colors group-hover/think:text-foreground">
          {isStreaming ? (
            <>
              <span>Thinking</span>
              <span aria-hidden="true" className="text-content-tertiary">
                ·
              </span>
              <span className="min-w-[2.15em] font-mono text-[0.85em] tracking-normal text-content-tertiary tabular-nums">
                {elapsedLabel ?? "0s"}
              </span>
            </>
          ) : elapsedLabel !== null ? (
            <>
              <span>Worked for</span>
              <span className="font-mono text-[0.85em] tracking-normal text-content-tertiary tabular-nums">
                {elapsedLabel}
              </span>
            </>
          ) : (
            <span>Reasoning</span>
          )}
        </span>
        <ChevronRightIcon
          aria-hidden="true"
          className="size-[0.9em] shrink-0 text-content-tertiary transition-transform duration-200 group-hover/think:text-content-secondary group-aria-expanded/think:rotate-90 motion-reduce:transition-none"
        />
      </Collapsible.Trigger>

      <Collapsible.Panel className="h-(--collapsible-panel-height) min-w-0 overflow-hidden transition-[height] duration-200 data-ending-style:h-0 data-starting-style:h-0 motion-reduce:transition-none">
        <div
          className={`mt-[0.45em] mb-[0.1em] border-l border-border py-[0.05em] ${
            isStreaming ? "ml-[0.7em] pl-[1.2em]" : "pl-[0.9em]"
          }`}
        >
          <p className="m-0 max-h-[19.5em] overflow-y-auto pr-[0.5em] text-[0.8125rem] leading-[1.65] whitespace-pre-wrap text-content-secondary [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {reasoning}
          </p>
        </div>
      </Collapsible.Panel>
    </Collapsible.Root>
  );
};

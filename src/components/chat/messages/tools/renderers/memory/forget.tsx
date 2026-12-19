import { useEffect, type FC } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { z } from "zod";
import {
  MEMORY_FORGET_TOOL_NAME,
  memoryToolSchemas,
} from "@/lib/ai/tools/memory";
import { useMemoryStore } from "@/lib/memory/store";
import type { MemoryItem } from "@/lib/memory/types";
import {
  DetailGate,
  EmptyNote,
  ErrorNote,
  ResultBadge,
  SummaryRow,
  SummaryStatus,
  SummaryText,
  blockErrorOf,
} from "../../shared";
import { defineRenderer, type RendererProps } from "../../types";
import { MemoryItemDetail } from "./parts";

const schema = memoryToolSchemas[MEMORY_FORGET_TOOL_NAME];
type Input = z.infer<(typeof schema)["input"]>;
type Output = z.infer<(typeof schema)["output"]>;

// One toast per forgotten tool call, even if the card remounts on a rerender.
const offeredUndo = new Set<string>();

/** Invisible sibling that offers undo once the forget result is on screen. */
const ForgetUndoToast: FC<{ toolCallId: string; item: MemoryItem }> = ({
  toolCallId,
  item,
}) => {
  useEffect(() => {
    if (offeredUndo.has(toolCallId)) return;
    offeredUndo.add(toolCallId);

    toast("Memory forgotten", {
      action: {
        label: "Undo",
        onClick: () => useMemoryStore.getState().restore([item]),
      },
    });
  }, [toolCallId, item]);

  return null;
};

const Summary: FC<RendererProps<Input, Output>> = ({ block, input, output }) => {
  const label = output?.item?.statement ?? input?.id ?? null;

  return (
    <>
      {output?.ok && output.item ? (
        <ForgetUndoToast toolCallId={block.id} item={output.item} />
      ) : null}
      <SummaryRow>
        {label ? <SummaryText title={label}>{label}</SummaryText> : null}
        <SummaryStatus block={block}>
          {output?.ok ? <ResultBadge>forgotten</ResultBadge> : null}
        </SummaryStatus>
      </SummaryRow>
    </>
  );
};

const Detail: FC<RendererProps<Input, Output>> = ({ block, output }) => {
  const error = blockErrorOf(block);
  if (error) return <ErrorNote>{error}</ErrorNote>;

  return (
    <DetailGate block={block} executingLabel="Forgetting…">
      {!output?.ok ? (
        <ErrorNote>{output?.error ?? "This memory could not be forgotten."}</ErrorNote>
      ) : output.item ? (
        <div className="flex flex-col gap-2">
          <EmptyNote>Removed from memory. You can undo this.</EmptyNote>
          <MemoryItemDetail item={output.item} />
        </div>
      ) : (
        <EmptyNote>Removed from memory.</EmptyNote>
      )}
    </DetailGate>
  );
};

export const renderer = defineRenderer<Input, Output>({
  icon: Trash2,
  title: "Forget memory",
  consequence: "write",
  verb: "Forget",
  danger: true,
  executingTitle: "Forgetting memory",
  intent: (input) => `Forget memory ${input.id}`,
  inputSchema: schema.input,
  outputSchema: schema.output,
  Summary,
  Detail,
});

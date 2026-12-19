import { useEffect, type FC } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { z } from "zod";
import {
  SHARD_FORGET_TOOL_NAME,
  shardToolSchemas,
} from "@/lib/ai/tools/memory";
import { useMemoryStore } from "@/lib/memory/store";
import type { Shard } from "@/lib/memory/types";
import type { ToolCallBlock } from "@/lib/store/session/types";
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

const schema = shardToolSchemas[SHARD_FORGET_TOOL_NAME];
type Input = z.infer<(typeof schema)["input"]>;
type Output = z.infer<(typeof schema)["output"]>;

// One toast per forgotten tool call, even if the card remounts on a rerender.
const offeredUndo = new Set<string>();

/** Invisible sibling that offers undo once the forget result is on screen. */
const ForgetUndoToast: FC<{ toolCallId: string; item: Shard }> = ({
  toolCallId,
  item,
}) => {
  useEffect(() => {
    if (offeredUndo.has(toolCallId)) return;
    offeredUndo.add(toolCallId);

    toast("Forgotten", {
      description: "I won't use that again.",
      action: {
        label: "Undo",
        onClick: () => useMemoryStore.getState().restore([item]),
      },
    });
  }, [toolCallId, item]);

  return null;
};

/**
 * A forget call leaves no card. The toast is the whole surface, so the
 * transcript stays clean and the undo is still one tap away.
 */
export const MemoryForgetToast: FC<{ block: ToolCallBlock }> = ({ block }) => {
  const output = schema.output.safeParse(block.output);
  if (!output.success || !output.data.ok || !output.data.item) return null;
  return <ForgetUndoToast toolCallId={block.id} item={output.data.item} />;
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
        <ErrorNote>{output?.error ?? "This shard could not be forgotten."}</ErrorNote>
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

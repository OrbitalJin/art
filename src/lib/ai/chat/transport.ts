import {
  convertToModelMessages,
  toUIMessageStream,
  validateUIMessages,
  type Agent,
  type ChatTransport,
  type StreamTextTransform,
  type TextStreamPart,
  type ToolSet,
  type UIMessageChunk,
} from "ai";
import { z } from "zod";
import type { ModelId } from "@/lib/ai/models";
import type { MemoryTurn } from "@/lib/memory/prompt";
import {
  shardKindSchema,
  shardSourceSchema,
} from "@/lib/memory/schema";
import type { ChatMetadata, ChatUIMessage } from "./message-adapter";

const shardReceiptEntrySchema = z.object({
  id: z.string().min(1),
  kind: shardKindSchema,
  statement: z.string(),
  source: shardSourceSchema.optional(),
});

/** The serializable memory snapshot carried by one turn. */
export const memoryTurnSchema = z.object({
  enabled: z.boolean(),
  mode: z.enum(["auto", "ask", "off"]).optional(),
  prompt: z.string(),
  refs: z.array(z.string()),
  coreIds: z.array(z.string()),
  writes: z.boolean().optional(),
  // Snapshots sent before the receipt existed carry no entries; they fall back
  // to resolving `shardRefs` against the live store.
  receipt: z.array(shardReceiptEntrySchema).default([]),
}) as z.ZodType<MemoryTurn>;

/** Per-turn inputs the transport hands to the agent's `prepareCall`. */
export const turnOptionsSchema = z.object({
  quick: z.boolean(),
  startedAt: z.number(),
  /** The snapshot computed once when the user sent; absent before memory shipped. */
  memory: memoryTurnSchema.optional(),
});

export type TurnOptions = z.infer<typeof turnOptionsSchema>;

/**
 * Everything a send needs that the SDK's transport has no slot for. The chat
 * re-passes this body on an automatic approval continuation, so a resumed turn
 * keeps its mode and its creation time.
 */
export const turnBodySchema = z.object({
  turn: turnOptionsSchema,
  /** The model that will run this turn, stamped into the message. */
  modelId: z.string().min(1),
});

export type TurnBody = z.infer<typeof turnBodySchema>;

/** The request body for one send: the turn's options and the model running it. */
export const turnBody = (turn: TurnOptions, modelId: ModelId): TurnBody => ({
  turn,
  modelId,
});

/** The agent surface this transport uses: tools to convert, stream to run. */
export type SessionAgent = Pick<Agent<TurnOptions, ToolSet>, "tools" | "stream">;

export interface SessionChatTransportOptions {
  agent: SessionAgent;
  /** The pacing transform the agent applies to its output stream. */
  transform: StreamTextTransform<ToolSet>;
}

const metadataOf = (
  { turn, modelId }: TurnBody,
  part: TextStreamPart<ToolSet>,
): ChatMetadata | undefined => {
  if (part.type === "start") {
    return { createdAt: turn.startedAt, modelId };
  }
  if (part.type === "finish") {
    return {
      createdAt: turn.startedAt,
      modelId,
      usage: {
        input: part.totalUsage.inputTokens ?? 0,
        output: part.totalUsage.outputTokens ?? 0,
      },
      // The receipt is the list that was actually injected, not a recompute.
      ...(turn.memory?.refs.length ? { shardRefs: turn.memory.refs } : {}),
      ...(turn.memory?.receipt.length
        ? { shardReceipt: turn.memory.receipt }
        : {}),
    };
  }
  return undefined;
};

/**
 * The SDK's direct transport, with two deviations: it forwards the stream
 * transform to the agent call, and it reads the per-request turn options and
 * turn metadata from the chat request body instead of constructor options.
 */
export class SessionChatTransport implements ChatTransport<ChatUIMessage> {
  private readonly agent: SessionAgent;
  private readonly transform: StreamTextTransform<ToolSet>;

  constructor({ agent, transform }: SessionChatTransportOptions) {
    this.agent = agent;
    this.transform = transform;
  }

  async sendMessages({
    messages,
    abortSignal,
    body,
  }: Parameters<ChatTransport<ChatUIMessage>["sendMessages"]>[0]): Promise<
    ReadableStream<UIMessageChunk>
  > {
    const request = turnBodySchema.parse(body);
    const validated = await validateUIMessages<ChatUIMessage>({
      messages,
      tools: this.agent.tools,
    });
    const modelMessages = await convertToModelMessages(validated, {
      tools: this.agent.tools,
    });
    const result = await this.agent.stream({
      prompt: modelMessages,
      abortSignal,
      options: request.turn,
      experimental_transform: this.transform,
    });

    return toUIMessageStream({
      originalMessages: validated,
      stream: result.stream,
      tools: this.agent.tools,
      messageMetadata: ({ part }) => metadataOf(request, part),
    });
  }

  /** There is no server-side stream to reconnect to. */
  async reconnectToStream(): Promise<null> {
    return null;
  }
}

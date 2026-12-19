import React from "react";
import { useCopy } from "@/hooks/use-copy";
import { Check, Copy, GitBranch } from "lucide-react";
import {
  createdAtOf,
  memoryReceiptOf,
  memoryRefsOf,
  modelIdOf,
  textOf,
  usageOf,
  type ChatUIMessage,
} from "@/lib/ai/chat/message-adapter";
import { MessageBody } from "./parts";
import { MemoryReceipt } from "./tools/renderers/memory/receipt";
import { cn, formatDate, formatMessageTime } from "@/lib/utils";
import { modelDisplayOf } from "@/lib/ai/model-display";
import { useModelCatalog } from "@/lib/store/use-model-catalog-store";
import { useSessionIndex } from "@/lib/store/session/index-store";
import { branchFromSession } from "@/lib/store/session/commands";
import { toast } from "sonner";
import { FooterAction } from "./footer-action";
import { useChatStream } from "@/hooks/use-chat-stream";

const MessageMeta: React.FC<{
  tokens: number;
  modelName?: string;
  premium: boolean;
  createdAt?: number;
}> = ({ tokens, modelName, premium, createdAt }) => {
  const modelClasses = cn(premium && "text-amber-500/70");
  const hasModel = Boolean(modelName);
  const hasMeta = tokens > 0 || hasModel;

  return (
    <div className="flex cursor-default items-center gap-1.5 text-xs text-muted-foreground/60 select-none">
      {tokens > 0 && (
        <span className="tabular-nums">{tokens.toLocaleString()} tokens</span>
      )}
      {tokens > 0 && modelName && <span aria-hidden>·</span>}
      {modelName && <span className={modelClasses}>{modelName}</span>}
      {createdAt !== undefined && hasMeta && <span aria-hidden>·</span>}
      {createdAt !== undefined && (
        <time
          dateTime={new Date(createdAt).toISOString()}
          title={formatDate(createdAt)}
          className="tabular-nums"
        >
          {formatMessageTime(createdAt)}
        </time>
      )}
    </div>
  );
};

export const AssistantMessage: React.FC<ChatUIMessage> = (message) => {
  const messageId = message.id;
  const modelId = modelIdOf(message);
  const createdAt = createdAtOf(message);
  const { output } = usageOf(message);

  const activeId = useSessionIndex((state) => state.activeId);
  const { isSending, streamingMessageId } = useChatStream();

  const content = textOf(message);
  const { copied, copy } = useCopy(content);
  const catalogModels = useModelCatalog();
  const memoryRefs = memoryRefsOf(message);
  const memoryReceipt = memoryReceiptOf(message);

  const model = modelId ? modelDisplayOf(modelId, catalogModels) : null;
  const premium = model?.premium ?? false;

  const hasContent = message.parts.length > 0;
  const isStreamingMessage = messageId === streamingMessageId;
  const shouldRenderFooter = hasContent && !isStreamingMessage;

  const handleBranch = async () => {
    if (!activeId || isSending) return;

    const success = await branchFromSession(activeId, messageId, true);
    if (success) {
      toast.info("Session branched successfully");
    } else {
      toast.error("Failed to branch: Session not found");
    }
  };

  const footerClasses = cn(
    "mt-2 flex items-center justify-between gap-3",
    "opacity-0 transition-opacity duration-150",
    "group-hover:opacity-100 focus-within:opacity-100",
  );

  return (
    <div className="group relative w-full min-w-0 animate-in fade-in duration-100 select-auto">
      <div className="min-w-0 leading-7 text-foreground/80 text-base">
        <MessageBody message={message} streaming={isStreamingMessage} />

        {/* The receipt is always visible, unlike the hover-only action row. */}
        <MemoryReceipt refs={memoryRefs} receipt={memoryReceipt} />

        {shouldRenderFooter && (
          <div className={footerClasses}>
            <div className="flex items-center gap-0.5">
              <FooterAction label={copied ? "Copied" : "Copy"} onClick={copy}>
                {copied ? (
                  <Check className="size-3.5 text-emerald-500" />
                ) : (
                  <Copy className="size-3.5" />
                )}
              </FooterAction>

              <FooterAction
                label="Branch off"
                disabled={isSending}
                onClick={handleBranch}
              >
                <GitBranch className="size-3.5" />
              </FooterAction>
            </div>

            <MessageMeta
              tokens={output}
              modelName={model?.name}
              premium={premium}
              createdAt={createdAt}
            />
          </div>
        )}
      </div>
    </div>
  );
};

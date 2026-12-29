import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { useChat } from "@ai-sdk/react";
import { writeText } from "@tauri-apps/plugin-clipboard-manager";
import { ArrowUp, MessagesSquare, Square, X } from "lucide-react";
import { Renderer } from "@/components/chat/messages/renderer";
import { ThinkingSection } from "@/components/chat/messages/thinking-section";
import type { SideChatState, SideChatTarget } from "@/lib/sidechat/types";
import { useModelCatalog } from "@/lib/store/use-model-catalog-store";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import { modelDisplayOf } from "@/lib/ai/model-display";
import {
  modelIdOf,
  statusOf,
  textOf,
  type ChatUIMessage,
} from "@/lib/ai/chat/message-adapter";
import { cn } from "@/lib/utils";

const STICK_THRESHOLD = 48;
const MAX_INPUT_HEIGHT = 84;

/** Reasoning parts joined in order; the fold always renders above the reply. */
const reasoningOf = (message: ChatUIMessage): string =>
  message.parts
    .flatMap((part) => (part.type === "reasoning" ? [part.text] : []))
    .filter((text) => text.trim().length > 0)
    .join("\n\n");

const EmptySideChat: React.FC<{
  starters: readonly string[];
  onPick: (text: string) => void;
}> = ({ starters, onPick }) => (
  <div className="flex flex-col gap-1.5">
    {starters.map((starter, index) => (
      <button
        key={starter}
        type="button"
        onClick={() => onPick(starter)}
        className="flex w-full items-center justify-between gap-3 rounded-md border border-border bg-card px-3 py-2 text-left text-[12px] leading-[1.4] text-foreground outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent focus-visible:text-accent-foreground"
      >
        <span>{starter}</span>
        <span className="shrink-0 font-mono text-[10px] leading-none text-content-tertiary">
          {index + 1}
        </span>
      </button>
    ))}
  </div>
);

interface AssistantTurnProps {
  message: ChatUIMessage;
  text: string;
  streaming: boolean;
  copied: boolean;
  modelName: string;
  onCopy: () => void;
}

const AssistantTurnView: React.FC<AssistantTurnProps> = ({
  message,
  text,
  streaming,
  copied,
  modelName,
  onCopy,
}) => {
  const status = statusOf(message);
  const stopped = status === "aborted";
  const hasProse = text.trim().length > 0;
  const reasoning = reasoningOf(message);
  const hasReasoning = reasoning.trim().length > 0;
  const reasoningActive = streaming && !hasProse;
  const showThinking = hasReasoning || (streaming && !hasProse);

  if (!hasProse && !hasReasoning && !streaming && !stopped) return null;

  return (
    <div className="min-w-0 text-[12.5px] leading-[1.6] text-foreground">
      {showThinking ? (
        <ThinkingSection
          reasoning={reasoning}
          status={
            hasReasoning && !reasoningActive ? "done" : "streaming"
          }
        />
      ) : null}
      {hasProse ? (
        <div className="min-w-0 break-words">
          <Renderer
            content={text}
            streaming={streaming}
            className={cn(
              "text-[12.5px] leading-[1.64] text-foreground",
              "[&_p]:my-2 [&_p:first-child]:mt-0 [&_p:last-child]:mb-0",
              "[&_ul]:my-2 [&_ol]:my-2 [&_li]:my-0.5",
              "[&_pre]:text-[10.5px]",
            )}
          />
        </div>
      ) : null}
      {!streaming ? (
        <div className="mt-2 flex items-center justify-between gap-2">
          <span className="font-mono text-[9px] leading-none text-content-tertiary">
            {stopped ? "Stopped" : modelName}
          </span>
          {hasProse ? (
            <button
              type="button"
              onClick={onCopy}
              aria-label={copied ? "Copied reply" : "Copy reply"}
              className="rounded-sm text-[10px] leading-none text-content-tertiary outline-none transition-colors hover:text-foreground focus-visible:text-foreground focus-visible:underline"
            >
              {copied ? "Copied" : "Copy"}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
};

const UserTurn: React.FC<{ message: ChatUIMessage }> = ({ message }) => {
  const text = message.metadata?.displayText ?? textOf(message);
  return (
    <div className="max-w-[88%] self-end rounded-md bg-muted px-2.5 py-[7px] text-xs leading-[1.5] font-normal break-words whitespace-pre-wrap text-foreground">
      {text}
    </div>
  );
};

interface SideChatPanelProps {
  sideChat: SideChatState;
  target: SideChatTarget;
  onClose: () => void;
  onSend: (text: string) => boolean;
  onStop: () => void;
}

/**
 * The target-agnostic ephemeral side chat. Title, subtitle, placeholder,
 * starters, model fallback, and copy come from the active target. Its
 * transcript lives only in the transient Chat instance; the draft is local so
 * typing never re-renders the app around it.
 */
export const SideChatPanel: React.FC<SideChatPanelProps> = ({
  sideChat,
  target,
  onClose,
  onSend,
  onStop,
}) => {
  const { messages, status, error } = useChat({ chat: sideChat.chat });
  const catalogModels = useModelCatalog();
  const enterKeySends = useSettingsStore((state) => state.enterKeySends);

  const [draft, setDraft] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const stickRef = useRef(true);
  const copyTimerRef = useRef<number | null>(null);

  const streaming = status === "submitted" || status === "streaming";

  const visible = messages
    .slice(sideChat.seedCount)
    .filter((message) => message.role === "user" || message.role === "assistant");
  const lastVisible = visible[visible.length - 1];
  const waitingForReply = streaming && lastVisible?.role !== "assistant";
  const errorMessage =
    sideChat.error ??
    actionError ??
    (error ? error.message.trim() || "Side chat failed." : null);

  // Focus the aside input when opened or refocused. Closing explicitly returns
  // focus to the main composer instead.
  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
  }, [sideChat.focusToken, sideChat.chat.id]);

  // Grow the plain textarea up to the compact cap.
  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    input.style.height = "auto";
    input.style.height = `${Math.min(input.scrollHeight, MAX_INPUT_HEIGHT)}px`;
  }, [draft]);

  // Follow the stream only while the reader is already near the bottom.
  useEffect(() => {
    const viewport = scrollRef.current;
    if (!viewport || !stickRef.current) return;
    viewport.scrollTop = viewport.scrollHeight;
  }, [messages, status, error, sideChat.error]);

  useEffect(
    () => () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    },
    [],
  );

  const handleScroll = () => {
    const viewport = scrollRef.current;
    if (!viewport) return;
    stickRef.current =
      viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight <=
      STICK_THRESHOLD;
  };

  const handleSend = () => {
    if (streaming) return;
    const text = draft.trim();
    if (!text) return;
    if (onSend(text)) {
      setDraft("");
      setActionError(null);
    }
    inputRef.current?.focus({ preventScroll: true });
  };

  const handleSuggestion = (text: string) => {
    if (streaming) return;
    if (onSend(text)) setActionError(null);
    inputRef.current?.focus({ preventScroll: true });
  };

  const handleStop = () => {
    onStop();
    inputRef.current?.focus({ preventScroll: true });
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    const starterIndex = /^[1-9]$/.test(event.key)
      ? Number(event.key) - 1
      : -1;
    if (
      visible.length === 0 &&
      !errorMessage &&
      draft.length === 0 &&
      !streaming &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.altKey &&
      starterIndex >= 0 &&
      starterIndex < target.starters.length
    ) {
      const starter = target.starters[starterIndex];
      if (starter) {
        event.preventDefault();
        handleSuggestion(starter);
        return;
      }
    }
    if (event.key !== "Enter") return;
    const shouldSend = enterKeySends ? !event.shiftKey : event.shiftKey;
    if (!shouldSend) return;
    event.preventDefault();
    handleSend();
  };

  const handleCopy = async (message: ChatUIMessage, text: string) => {
    try {
      try {
        await writeText(text);
      } catch {
        await navigator.clipboard.writeText(text);
      }
      setActionError(null);
      setCopiedId(message.id);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedId(null);
        copyTimerRef.current = null;
      }, 2000);
    } catch (copyError) {
      console.error("Side chat copy failed", copyError);
      setActionError("Couldn't copy the reply.");
    }
  };

  const modelNameFor = (message: ChatUIMessage): string => {
    const modelId = modelIdOf(message) ?? target.fallbackModelId;
    return modelDisplayOf(modelId, catalogModels).name;
  };

  const lastMessageId = messages[messages.length - 1]?.id;
  const isEmpty = visible.length === 0 && !errorMessage;

  return (
    <div className="animate-in flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background duration-150 fade-in slide-in-from-right-1 motion-reduce:animate-none">
      <header className="flex h-12 shrink-0 items-center gap-3 border-b border-border pr-2 pl-3.5">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h2 className="truncate text-[13px] leading-[18px] font-medium tracking-[-0.01em] text-foreground">
            {target.title}
          </h2>
          <p
            className="truncate text-[11px] leading-[15px] text-content-tertiary"
            title={target.subtitle}
          >
            {target.subtitle}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Discard side chat"
          title="Discard side chat"
          className="flex h-7 shrink-0 items-center gap-1.5 rounded-md border border-border bg-card pr-2.5 pl-2 text-[11px] leading-none font-medium text-content-secondary outline-none transition-colors hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive focus-visible:border-destructive/40 focus-visible:bg-destructive/10 focus-visible:text-destructive"
        >
          <X className="size-3" strokeWidth={1.75} />
          Discard
        </button>
      </header>

      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain scroll-fade-y"
      >
        {visible.length > 0 ? (
          <div className="flex flex-col gap-[18px] px-[14px] pt-1.5 pb-[14px]">
            {visible.map((message, index) => {
              if (message.role === "user") {
                return <UserTurn key={message.id} message={message} />;
              }
              const isStreamingTurn =
                streaming &&
                index === visible.length - 1 &&
                message.id === lastMessageId;
              const text = textOf(message);
              return (
                <AssistantTurnView
                  key={message.id}
                  message={message}
                  text={text}
                  streaming={isStreamingTurn}
                  copied={copiedId === message.id}
                  modelName={modelNameFor(message)}
                  onCopy={() => void handleCopy(message, text)}
                />
              );
            })}
            {waitingForReply ? (
              <div className="min-w-0">
                <ThinkingSection reasoning="" status="streaming" />
              </div>
            ) : null}
          </div>
        ) : isEmpty ? (
          <div className="flex min-h-full flex-col items-center justify-center gap-2.5 px-6 pb-8 text-center">
            <span
              aria-hidden
              className="grid size-9 place-items-center rounded-lg border border-border bg-card text-content-tertiary"
            >
              <MessagesSquare className="size-4" strokeWidth={1.75} />
            </span>
            <div className="flex flex-col gap-1">
              <p className="m-0 text-[12px] leading-[1.4] font-medium text-foreground">
                Ask about this context
              </p>
              <p className="m-0 text-[11px] leading-[1.5] text-content-tertiary">
                Pick a suggestion below, or write your own question.
              </p>
            </div>
          </div>
        ) : null}
        {errorMessage ? (
          <div
            role="alert"
            className={cn("px-[14px] pb-[14px]", visible.length === 0 && "pt-[14px]")}
          >
            <div className="rounded-md border border-destructive/30 bg-destructive/5 px-2.5 py-2 text-[11px] leading-snug text-destructive">
              {errorMessage}
            </div>
          </div>
        ) : null}
      </div>

      <footer className="flex shrink-0 flex-col gap-2.5 px-[14px] pb-3 pt-2">
        {isEmpty ? (
          <>
            <p className="m-0 text-center text-[10px] leading-[1.4] text-content-tertiary">
              {target.emptyHint}
            </p>
            <EmptySideChat starters={target.starters} onPick={handleSuggestion} />
          </>
        ) : null}
        <div className="flex items-end gap-2 rounded-lg border border-border bg-card px-2.5 py-2">
          <textarea
            ref={inputRef}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={handleKeyDown}
            rows={1}
            placeholder={target.placeholder}
            aria-label="Ask a question"
            spellCheck={false}
            autoCapitalize="off"
            className="block max-h-[84px] min-h-[28px] min-w-0 flex-1 resize-none overflow-y-auto border-0 bg-transparent px-0 py-[3px] text-[12.5px] leading-[22px] text-foreground caret-primary outline-none focus:outline-none focus-visible:outline-none placeholder:text-content-tertiary"
          />
          <button
            type="button"
            onClick={streaming ? handleStop : handleSend}
            disabled={!streaming && !draft.trim()}
            aria-label={streaming ? "Stop generating" : "Send message"}
            title={streaming ? "Stop" : "Send"}
            className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground outline-none transition-opacity hover:opacity-90 focus-visible:outline-none disabled:bg-muted disabled:text-content-tertiary disabled:opacity-100 disabled:hover:opacity-100"
          >
            {streaming ? (
              <Square className="size-3 fill-current" />
            ) : (
              <ArrowUp className="size-3.5" strokeWidth={2} />
            )}
          </button>
        </div>
      </footer>
    </div>
  );
};

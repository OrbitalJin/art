import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { useChat } from "@ai-sdk/react";
import { writeText } from "@tauri-apps/plugin-clipboard-manager";
import { ArrowUp, Square, X } from "lucide-react";
import { Renderer } from "@/components/chat/messages/renderer";
import { ThinkingSection } from "@/components/chat/messages/thinking-section";
import { useFrameLayout } from "@/layout/frame-context";
import type { SideChatState } from "@/contexts/chat-context";
import { useModelCatalog } from "@/lib/store/use-model-catalog-store";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import { modelDisplayOf } from "@/lib/ai/model-display";
import type { ModelId } from "@/lib/ai/models";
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

const WaitingIndicator: React.FC = () => (
  <span className="inline-block animate-pulse text-[10.5px] leading-none text-content-secondary motion-reduce:animate-none">
    Thinking
  </span>
);

const SIDE_CHAT_STARTERS = [
  "Summarize this thread",
  "Explain the last reply",
  "What should I do next?",
] as const;

const EmptySideChat: React.FC<{ onPick: (text: string) => void }> = ({
  onPick,
}) => (
  <div className="flex flex-col gap-1.5 px-[14px] pt-3">
    {SIDE_CHAT_STARTERS.map((starter, index) => (
      <button
        key={starter}
        type="button"
        onClick={() => onPick(starter)}
        className="flex w-full items-center justify-between gap-3 rounded-[7px] border border-border bg-card px-3 py-[7px] text-left text-[12px] leading-[1.4] text-foreground outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent focus-visible:text-accent-foreground"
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

  if (!hasProse && !hasReasoning && !streaming && !stopped) return null;

  return (
    <div className="min-w-0 text-[12.5px] leading-[1.6] text-foreground">
      {hasReasoning ? (
        <ThinkingSection
          reasoning={reasoning}
          status={reasoningActive ? "streaming" : "done"}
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
      {streaming && !hasProse && !hasReasoning ? <WaitingIndicator /> : null}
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
    <div className="max-w-[88%] self-end rounded-[7px] bg-muted px-2.5 py-[7px] text-xs leading-[1.5] font-normal break-words whitespace-pre-wrap text-foreground">
      {text}
    </div>
  );
};

interface SideChatPanelProps {
  sideChat: SideChatState;
  fallbackModelId: ModelId;
  onClose: () => void;
  onSend: (text: string) => boolean;
  onStop: () => void;
}

/**
 * The ephemeral side chat that takes over the inspector rail while active.
 * Its transcript lives only in the transient Chat instance; the draft is local
 * so typing never re-renders the app around it.
 */
export const SideChatPanel: React.FC<SideChatPanelProps> = ({
  sideChat,
  fallbackModelId,
  onClose,
  onSend,
  onStop,
}) => {
  const { inspectorOpen } = useFrameLayout();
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

  // Focus the aside input when opened, refocused, or shown again after a
  // collapse. Closing explicitly returns focus to the main composer instead.
  useEffect(() => {
    if (!inspectorOpen) return;
    inputRef.current?.focus({ preventScroll: true });
  }, [inspectorOpen, sideChat.focusToken, sideChat.chat.id]);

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

  // Esc closes the aside, matching the empty-state hint.
  useEffect(() => {
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || event.isComposing)
        return;
      const target = event.target;
      if (
        target instanceof Element &&
        target.closest('[role="dialog"], [role="alertdialog"]')
      ) {
        return;
      }
      event.preventDefault();
      onClose();
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [onClose]);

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
    if (
      visible.length === 0 &&
      !errorMessage &&
      draft.length === 0 &&
      !streaming &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.altKey &&
      (event.key === "1" || event.key === "2" || event.key === "3")
    ) {
      const starter = SIDE_CHAT_STARTERS[Number(event.key) - 1];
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
    const modelId = modelIdOf(message) ?? fallbackModelId;
    return modelDisplayOf(modelId, catalogModels).name;
  };

  const lastMessageId = messages[messages.length - 1]?.id;
  const isEmpty = visible.length === 0 && !errorMessage;

  return (
    <div className="animate-in flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background duration-150 fade-in slide-in-from-right-1 motion-reduce:animate-none">
      <header className="flex h-[42px] shrink-0 items-center gap-2 border-b border-border pr-2 pl-[14px]">
        <h2 className="min-w-0 text-[13px] leading-5 font-semibold tracking-[-0.005em] text-foreground">
          Aside
        </h2>
        <span
          className="ml-auto shrink-0 text-[9.5px] leading-none whitespace-nowrap text-content-tertiary"
          title="Read-only and not saved. Closes with the side chat or when you leave this session."
        >
          Read-only · not saved
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close side chat and discard it"
          title="Close and discard"
          className="flex size-6 shrink-0 items-center justify-center rounded-[5px] text-content-secondary outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent focus-visible:text-accent-foreground"
        >
          <X className="size-[13px]" strokeWidth={1.75} />
        </button>
      </header>

      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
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
                <WaitingIndicator />
              </div>
            ) : null}
          </div>
        ) : errorMessage ? null : (
          <EmptySideChat onPick={handleSuggestion} />
        )}
        {errorMessage ? (
          <div
            role="alert"
            className={cn("px-[14px] pb-[14px]", visible.length === 0 && "pt-[14px]")}
          >
            <div className="rounded-[7px] border border-destructive/30 bg-destructive/5 px-2.5 py-2 text-[11px] leading-snug text-destructive">
              {errorMessage}
            </div>
          </div>
        ) : null}
      </div>

      <footer className="flex shrink-0 flex-col gap-4 px-[14px] pb-[10px]">
        {isEmpty ? (
          <p className="m-0 text-center text-[9.5px] leading-[1.4] text-content-tertiary">
            Press 1–3 in an empty box · Esc closes · /btw reopens
          </p>
        ) : null}
        <div className="flex flex-col gap-2 rounded-[9px] border border-border bg-card p-2.5">
          <span className="inline-flex w-fit items-center rounded-[4px] bg-muted px-1.5 py-[3px] text-[9.5px] leading-none text-content-secondary">
            Context: whole thread
          </span>
          <div className="flex items-end gap-2">
            <textarea
              ref={inputRef}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={handleKeyDown}
              rows={1}
              placeholder="Ask aside…"
              aria-label="Ask aside"
              spellCheck={false}
              autoCapitalize="off"
              className="block max-h-[84px] min-h-[22px] min-w-0 flex-1 resize-none overflow-y-auto border-0 bg-transparent p-0 text-[12.5px] leading-[22px] text-foreground caret-primary outline-none focus:outline-none focus-visible:outline-none placeholder:text-content-tertiary"
            />
            <button
              type="button"
              onClick={streaming ? handleStop : handleSend}
              disabled={!streaming && !draft.trim()}
              aria-label={streaming ? "Stop generating" : "Send aside"}
              title={streaming ? "Stop" : "Send"}
              className="flex size-[34px] shrink-0 items-center justify-center rounded-[7px] bg-primary text-primary-foreground outline-none transition-opacity hover:opacity-90 focus-visible:outline-none disabled:bg-muted disabled:text-content-tertiary disabled:opacity-100 disabled:hover:opacity-100"
            >
              {streaming ? (
                <Square className="size-3 fill-current" />
              ) : (
                <ArrowUp className="size-4" strokeWidth={2} />
              )}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};

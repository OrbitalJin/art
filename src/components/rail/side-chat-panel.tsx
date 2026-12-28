import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { useChat } from "@ai-sdk/react";
import { writeText } from "@tauri-apps/plugin-clipboard-manager";
import {
  ArrowUp,
  Check,
  Copy,
  MessagesSquare,
  Square,
  X,
} from "lucide-react";
import { Renderer } from "@/components/chat/messages/renderer";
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

const footerActionClassName =
  "-ml-1.5 flex h-[22px] items-center gap-[5px] rounded-[5px] px-1.5 text-[10px] font-medium leading-none text-content-secondary outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring/50";

const StreamingIndicator: React.FC = () => (
  <span className="inline-flex items-center gap-1.5 text-[10px] font-medium leading-none text-content-secondary">
    <span
      aria-hidden
      className="size-1.5 animate-pulse rounded-full bg-emerald-500 motion-reduce:animate-none"
    />
    <span>Writing</span>
    <span
      aria-hidden
      className="inline-block h-3 w-0.5 animate-pulse rounded-full bg-primary motion-reduce:animate-none"
    />
  </span>
);

const EmptySideChat: React.FC = () => (
  <div className="flex min-h-full flex-col items-center justify-center px-[30px] pb-[52px] pt-5 text-center">
    <span
      aria-hidden
      className="mb-3.5 grid size-10 place-items-center rounded-[11px] border border-border bg-muted text-content-secondary"
    >
      <MessagesSquare className="size-[17px]" strokeWidth={1.75} />
    </span>
    <h3 className="text-sm font-semibold leading-[1.32] tracking-[-0.012em] text-foreground">
      Ask a quick aside.
    </h3>
    <p className="mt-1.5 max-w-[224px] text-[11.5px] leading-[1.62] text-content-secondary">
      It can read this chat as it is now. Nothing here is saved, and the thread
      stays untouched.
    </p>
    <div className="mt-3.5 flex flex-wrap items-center justify-center gap-1.5 text-[10px] leading-normal text-content-secondary">
      <kbd className="inline-flex h-[19px] items-center rounded-sm border border-border bg-card px-1.5 font-mono text-[9px] leading-none text-foreground">
        /btw
      </kbd>
      <span>in the main composer opens this pane.</span>
    </div>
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

const AssistantTurnView: React.FC<AssistantTurnProps & { message: ChatUIMessage }> = ({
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

  if (!hasProse && !streaming && !stopped) return null;

  return (
    <div className="min-w-0 text-[12.5px] leading-[1.6] text-foreground">
      {hasProse ? (
        <div className="min-w-0 break-words">
          <Renderer
            content={text}
            streaming={streaming}
            className={cn(
              "text-[12.5px] leading-[1.6] text-foreground",
              "[&_p]:my-2 [&_p:first-child]:mt-0 [&_p:last-child]:mb-0",
              "[&_ul]:my-2 [&_ol]:my-2 [&_li]:my-0.5",
              "[&_pre]:text-[10.5px]",
            )}
          />
        </div>
      ) : null}
      <div className="mt-1 flex min-h-[22px] items-center gap-2">
        {streaming ? (
          <StreamingIndicator />
        ) : (
          <>
            {hasProse ? (
              <button
                type="button"
                onClick={onCopy}
                aria-label={copied ? "Copied reply" : "Copy reply"}
                title="Copy"
                className={footerActionClassName}
              >
                {copied ? (
                  <Check className="size-[11px] text-emerald-500" />
                ) : (
                  <Copy className="size-[11px]" />
                )}
                <span>{copied ? "Copied" : "Copy"}</span>
              </button>
            ) : null}
            <span className="ml-auto whitespace-nowrap font-mono text-[9px] leading-none text-content-secondary">
              {stopped ? "Stopped" : modelName}
            </span>
          </>
        )}
      </div>
    </div>
  );
};

const UserTurn: React.FC<{ message: ChatUIMessage }> = ({ message }) => {
  const text = message.metadata?.displayText ?? textOf(message);
  return (
    <div className="ml-[18px] whitespace-pre-wrap break-words rounded-lg bg-muted px-2.5 py-2 text-[11.5px] font-normal leading-[1.5] text-foreground">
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

  const handleStop = () => {
    onStop();
    inputRef.current?.focus({ preventScroll: true });
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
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

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-card">
      <header className="shrink-0 border-b border-border bg-background">
        <div className="flex items-center gap-2 pl-4 pr-2 pt-[11px]">
          <h2 className="min-w-0 flex-1 text-[13px] font-semibold leading-5 tracking-[-0.008em] text-foreground">
            Side chat
          </h2>
          <span
            className="inline-flex shrink-0 items-center gap-[5px] whitespace-nowrap text-[10px] font-medium leading-none text-content-secondary"
            title="Transient: it closes with the side chat or when you leave this session."
          >
            <span
              aria-hidden
              className="size-1.5 shrink-0 rounded-full border-[1.5px] border-primary"
            />
            Ephemeral
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close side chat and discard it"
            title="Close side chat and discard"
            className="flex size-[26px] shrink-0 items-center justify-center rounded-full text-content-secondary outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            <X className="size-[15px]" strokeWidth={1.75} />
          </button>
        </div>
        <div
          aria-label="Read-only. Can read this chat, won't change anything."
          className="mt-0.5 whitespace-nowrap pb-[11px] pl-4 pr-2 text-[10.5px] leading-[15px] text-content-secondary"
        >
          Can read this chat, won't change anything.
        </div>
      </header>

      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
      >
        {visible.length > 0 ? (
          <div className="flex flex-col gap-[13px] px-3 pb-4 pt-3">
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
                <StreamingIndicator />
              </div>
            ) : null}
          </div>
        ) : errorMessage ? null : (
          <EmptySideChat />
        )}
        {errorMessage ? (
          <div
            role="alert"
            className={cn(
              "px-3 pb-3",
              visible.length === 0 && "pt-3",
            )}
          >
            <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-2.5 py-2 text-[11px] leading-snug text-destructive">
              {errorMessage}
            </div>
          </div>
        ) : null}
      </div>

      <footer className="shrink-0 border-t border-border bg-background px-3 pb-3 pt-2.5">
        <div className="flex min-h-11 items-end gap-1.5 rounded-full border border-border bg-card py-[5px] pl-[15px] pr-[5px] shadow-sm transition-[border-color,box-shadow] duration-150 focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/25 motion-reduce:transition-none">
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
            className="block max-h-[84px] min-w-0 flex-1 resize-none overflow-y-auto border-0 bg-transparent py-1.5 text-[13px] leading-[22px] text-foreground caret-primary outline-none placeholder:text-content-secondary"
          />
          <button
            type="button"
            onClick={streaming ? handleStop : handleSend}
            disabled={!streaming && !draft.trim()}
            aria-label={streaming ? "Stop generating" : "Send aside"}
            title={streaming ? "Stop" : "Send"}
            className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring/50 disabled:opacity-30 disabled:hover:opacity-30"
          >
            {streaming ? (
              <Square className="size-[11px] animate-pulse fill-current motion-reduce:animate-none" />
            ) : (
              <ArrowUp className="size-[15px]" strokeWidth={2} />
            )}
          </button>
        </div>
      </footer>
    </div>
  );
};

import React, { useEffect, useRef, useState } from "react";
import { Renderer } from "./renderer";
import {
  attachmentsOf,
  createdAtOf,
  textOf,
  type ChatUIMessage,
} from "@/lib/ai/chat/message-adapter";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import { useChatMessages } from "@/contexts/chat-context";
import { cn } from "@/lib/utils";
import { EditBox } from "./edit-box";
import { MessageAttachments } from "./message-attachments";
import { MessageFooter } from "./message-footer";
import { MessageRefs } from "./message-refs";

/* ------------------------------ User message ------------------------------ */

export const UserMessage: React.FC<ChatUIMessage> = (message) => {
  const content = message.metadata?.displayText ?? textOf(message);
  const attachments = attachmentsOf(message) ?? [];
  const refs = message.metadata?.refs ?? [];
  const createdAt = createdAtOf(message);

  const textAreaRef = useRef<HTMLTextAreaElement | null>(null);
  const { editMessage } = useChatMessages();
  const enterKeySends = useSettingsStore((state) => state.enterKeySends);

  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState<string>(content);
  const [prevText, setPrevText] = useState<string>(content);

  if (content !== prevText) {
    setPrevText(content);
    if (!isEditing) {
      setDraft(content);
    }
  }

  const handleCancelEdit = () => {
    setDraft(content);
    setIsEditing(false);
  };

  const handleSaveEdit = () => {
    const trimmed = draft.trim();

    if (!trimmed || trimmed === content) {
      setIsEditing(false);
      return;
    }

    editMessage(message.id, trimmed);
    setIsEditing(false);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.nativeEvent.isComposing) return;

    if (
      event.key === "Enter" &&
      (enterKeySends ? !event.shiftKey : event.shiftKey)
    ) {
      event.preventDefault();
      handleSaveEdit();
    }

    if (event.key === "Escape") {
      event.preventDefault();
      handleCancelEdit();
    }
  };

  useEffect(() => {
    const textarea = textAreaRef.current;
    if (textarea && isEditing) {
      textarea.style.height = "auto";
      textarea.style.height = `${textarea.scrollHeight}px`;
    }
  }, [draft, isEditing]);

  return (
    <div className="group flex w-full flex-col items-end gap-1.5 animate-in fade-in duration-100 select-auto">
      {isEditing ? (
        <EditBox
          draft={draft}
          enterKeySends={enterKeySends}
          textAreaRef={textAreaRef}
          onChange={setDraft}
          onKeyDown={handleKeyDown}
          onCancel={handleCancelEdit}
          onSave={handleSaveEdit}
        />
      ) : (
        <>
          <MessageAttachments attachments={attachments} />
          <MessageRefs refs={refs} />

          {content && (
            <div
              className={cn(
                "max-w-[85%] min-w-0 rounded-2xl rounded-tr-md px-4 py-2.5",
                "bg-card/50 text-sm leading-relaxed text-foreground/90",
                "border border-border/40",
              )}
            >
              <Renderer content={content} />
            </div>
          )}
        </>
      )}

      <MessageFooter
        content={content}
        messageId={message.id}
        createdAt={createdAt}
        setDraft={setDraft}
        setIsEditing={setIsEditing}
      />
    </div>
  );
};

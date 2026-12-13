import { useCallback } from "react";
import {
  Check,
  Copy,
  GitBranch,
  Pencil,
  RefreshCcw,
  Undo2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useSessionIndex } from "@/lib/store/session/index-store";
import { branchFromSession, revertMessage } from "@/lib/store/session/commands";
import { cn, formatDate, formatMessageTime } from "@/lib/utils";
import { toast } from "sonner";
import { useChatMessages } from "@/contexts/chat-context";
import { useChatStream } from "@/hooks/use-chat-stream";
import { useCopy } from "@/hooks/use-copy";
import { FooterAction } from "./footer-action";

const RevertAction: React.FC<{
  disabled: boolean;
  onConfirm: () => void;
}> = ({ disabled, onConfirm }) => (
  <AlertDialog>
    <Tooltip>
      <TooltipTrigger
        render={
          <AlertDialogTrigger
            render={
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label="Revert to here"
                disabled={disabled}
                className="size-7 text-muted-foreground/70 hover:bg-destructive/10 hover:text-destructive"
              />
            }
          />
        }
      >
        <Undo2 className="size-3.5" />
      </TooltipTrigger>
      <TooltipContent side="bottom">
        Revert: remove this and everything after it
      </TooltipContent>
    </Tooltip>

    <AlertDialogContent size="sm">
      <AlertDialogHeader>
        <AlertDialogTitle>Revert to here?</AlertDialogTitle>
        <AlertDialogDescription>
          This message and everything after it will be removed. This can't be
          undone.
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>Cancel</AlertDialogCancel>
        <AlertDialogAction variant="destructive" onClick={onConfirm}>
          Revert
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
);

interface FooterProps {
  messageId: string;
  content: string;
  createdAt?: number;
  setDraft: (draft: string) => void;
  setIsEditing: (editing: boolean) => void;
}

export const MessageFooter: React.FC<FooterProps> = ({
  content,
  messageId,
  createdAt,
  setDraft,
  setIsEditing,
}) => {
  const activeId = useSessionIndex((state) => state.activeId);

  const { isSending: disabled } = useChatStream();
  const { editMessage } = useChatMessages();
  const { copied, copy } = useCopy(content);

  const handleRevert = async () => {
    if (!activeId) return;

    const success = await revertMessage(activeId, messageId);
    if (success) {
      toast.success("Message reverted successfully");
    }
  };

  const handleBranch = async () => {
    if (!activeId || disabled) return;

    const success = await branchFromSession(activeId, messageId, false);
    if (success) {
      toast.info("Session branched successfully");
    } else {
      toast.error("Failed to branch: Session not found");
    }
  };

  const handleStartEdit = () => {
    if (disabled) return;
    setDraft(content);
    setIsEditing(true);
  };

  const handleRetry = useCallback(() => {
    editMessage(messageId, content);
  }, [content, editMessage, messageId]);

  return (
    <div
      className={cn(
        "flex items-center opacity-0 transition-opacity duration-150",
        "group-hover:opacity-100 focus-within:opacity-100",
      )}
    >
      {createdAt !== undefined && (
        <time
          dateTime={new Date(createdAt).toISOString()}
          title={formatDate(createdAt)}
          className="ml-1 text-xs tabular-nums text-muted-foreground/60 select-none"
        >
          {formatMessageTime(createdAt)}
        </time>
      )}
      <RevertAction disabled={disabled} onConfirm={handleRevert} />

      <FooterAction label="Retry" disabled={disabled} onClick={handleRetry}>
        <RefreshCcw className="size-3.5" />
      </FooterAction>

      <FooterAction
        label="Branch off"
        disabled={disabled}
        onClick={handleBranch}
      >
        <GitBranch className="size-3.5" />
      </FooterAction>

      <FooterAction label="Edit" disabled={disabled} onClick={handleStartEdit}>
        <Pencil className="size-3.5" />
      </FooterAction>

      <FooterAction label={copied ? "Copied" : "Copy"} onClick={copy}>
        {copied ? (
          <Check className="size-3.5 text-emerald-500" />
        ) : (
          <Copy className="size-3.5" />
        )}
      </FooterAction>
    </div>
  );
};

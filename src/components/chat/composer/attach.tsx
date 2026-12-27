import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useChatStream } from "@/hooks/use-chat-stream";
import { useUpload } from "@/hooks/use-upload";
import { useHasKey, useKeysLoading } from "@/lib/store/use-settings-store";
import { useKeyNotice } from "./use-key-notice";
import { Button } from "@/components/ui/button";
import { MAX_ATTACHMENT_SIZE } from "@/lib/utils/images";
import { composerControlClasses } from "./toolbar";
import { Plus } from "lucide-react";

const MAX_MB = Math.round(MAX_ATTACHMENT_SIZE / (1024 * 1024));

export const Attach = () => {
  const { pickFiles } = useUpload();
  const { isSending: disabled } = useChatStream();
  const hasUploadKey = useHasKey("uploads");
  const keysLoading = useKeysLoading();
  const keyNotice = useKeyNotice();

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Attach"
            onClick={() => void pickFiles()}
            disabled={disabled || !hasUploadKey}
            className={composerControlClasses}
          />
        }
      >
        <Plus className="size-3.5" />
      </TooltipTrigger>
      <TooltipContent>
        {hasUploadKey || keysLoading
          ? `Attach image or PDF · up to ${MAX_MB} MB`
          : `${keyNotice} to attach files`}
      </TooltipContent>
    </Tooltip>
  );
};

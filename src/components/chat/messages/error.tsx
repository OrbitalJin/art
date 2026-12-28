import { AlertCircle } from "lucide-react";
import { createdAtOf, type ChatUIMessage } from "@/lib/ai/chat/message-adapter";
import { Marker, MarkerContent } from "@/components/ui/marker";
import { cn, formatDate, formatMessageTime } from "@/lib/utils";

export const ErrorMessage: React.FC<ChatUIMessage> = (message) => {
  const createdAt = createdAtOf(message);

  return (
    <div className="group flex w-full min-w-0 flex-col gap-2 animate-in fade-in duration-100 select-auto">
      <Marker role="status">
        <MarkerContent
          className={cn(
            "flex items-center gap-1.5 rounded-full px-3 py-1",
            "bg-destructive/10 text-xs text-destructive ring-1 ring-inset ring-destructive/20 select-auto",
          )}
        >
          <AlertCircle className="size-3.5 shrink-0" strokeWidth={1.75} />
          Error occurred during request
        </MarkerContent>
      </Marker>

      {createdAt !== undefined && (
        <div
          className="
          flex justify-end opacity-0 transition-opacity duration-150
          group-hover:opacity-100 focus-within:opacity-100"
        >
          <time
            dateTime={new Date(createdAt).toISOString()}
            title={formatDate(createdAt)}
            className="text-xs tabular-nums text-content-tertiary select-none"
          >
            {formatMessageTime(createdAt)}
          </time>
        </div>
      )}
    </div>
  );
};

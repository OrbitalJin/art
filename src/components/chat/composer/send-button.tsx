import { ArrowUp, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

interface SendButtonProps {
  stopping: boolean;
  disabled: boolean;
  reason: string | null;
  onClick: () => void;
}

export const SendButton: React.FC<SendButtonProps> = ({
  stopping,
  disabled,
  reason,
  onClick,
}) => {
  const buttonClassName = cn(
    "size-7 rounded-full shadow-sm transition-opacity duration-200",
    disabled && "opacity-40",
  );

  const button = (
    <Button
      type="button"
      size="icon"
      aria-label={stopping ? "Stop generating" : "Send message"}
      className={buttonClassName}
      onClick={onClick}
      disabled={disabled}
    >
      {stopping ? (
        <Square className="size-3.5 animate-pulse fill-current motion-reduce:animate-none" />
      ) : (
        <ArrowUp className="size-4" />
      )}
    </Button>
  );

  if (!reason) return button;

  // A disabled button swallows pointer events, so the tooltip hangs off a wrapper.
  return (
    <Tooltip>
      <TooltipTrigger render={<span className="inline-flex" />}>
        {button}
      </TooltipTrigger>
      <TooltipContent side="top">{reason}</TooltipContent>
    </Tooltip>
  );
};

import { useNavigate } from "react-router-dom";
import { Hash } from "lucide-react";
import { cn } from "@/lib/utils";
import type { JournalRef } from "@/lib/journal/ref";

export const MessageRefs: React.FC<{ refs: JournalRef[] }> = ({ refs }) => {
  const navigate = useNavigate();
  if (refs.length === 0) return null;

  return (
    <div className="flex w-full flex-wrap justify-end gap-1.5">
      {refs.map((ref) => (
        <button
          key={ref.id}
          type="button"
          onClick={() => navigate(`/journal/${ref.id}`)}
          title={ref.title}
          className={cn(
            "inline-flex max-w-[280px] items-center gap-1 rounded-md border px-2 py-1 text-xs",
            "border-primary/40 bg-primary/10 text-primary transition-colors",
            "hover:bg-primary/20 focus-visible:ring-2 focus-visible:ring-ring",
          )}
        >
          <Hash className="size-3 shrink-0" />
          <span className="truncate">{ref.title}</span>
        </button>
      ))}
    </div>
  );
};

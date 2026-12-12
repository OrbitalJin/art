import { Button } from "@/components/ui/button";
import { PanelLeftClose, Plus, Search, X } from "lucide-react";
import { createSession } from "@/lib/store/session/commands";
import { cn } from "@/lib/utils";
import { useNavigate } from "react-router-dom";
import { useCallback } from "react";

interface Props {
  onClose?: () => void;
  query: string;
  setQuery: (query: string) => void;
}

export const SidebarHeader: React.FC<Props> = ({
  onClose,
  query,
  setQuery,
}) => {
  const navigate = useNavigate();

  const handleCreate = useCallback(() => {
    const id = createSession();
    navigate(`/session/${id}`);
  }, [navigate]);

  return (
    <div className="flex flex-col">
      <div className="flex gap-1.5 border-b border-border/50 p-2">
        <Button
          variant="outline"
          className="h-[30px] flex-1 items-center gap-1.5 text-[11.5px]"
          onClick={handleCreate}
        >
          <Plus className="h-3.5 w-3.5" /> New session
        </Button>
        {onClose && (
          <Button
            variant="outline"
            size="icon"
            onClick={onClose}
            className="size-[30px]"
          >
            <PanelLeftClose className="h-3.5 w-3.5" />
          </Button>
        )}
      </div>
      <div className="flex border-b border-border/50 bg-card/30 px-2 py-1.5">
        <div
          className={cn(
            "flex flex-1 flex-row items-center gap-2",
            "text-[11.5px] text-foreground/70",
          )}
        >
          <Search size={13} className="shrink-0 text-muted-foreground/60" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="flex-1 bg-transparent p-0.5 outline-none placeholder:text-muted-foreground/45"
            placeholder="Search sessions…"
          />
          {query && (
            <X
              size={13}
              className="cursor-pointer text-muted-foreground hover:text-foreground"
              onClick={() => setQuery("")}
            />
          )}
        </div>
      </div>
    </div>
  );
};

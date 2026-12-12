import { Button } from "@/components/ui/button";
import { PanelLeftClose, Plus, Search, X } from "lucide-react";
import { createSession } from "@/lib/store/session/commands";
import { cn } from "@/lib/utils";
import { useNavigate } from "react-router-dom";
import { useCallback, useRef } from "react";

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
  const searchRef = useRef<HTMLInputElement>(null);

  const handleCreate = useCallback(() => {
    const id = createSession();
    navigate(`/session/${id}`);
  }, [navigate]);

  return (
    <div className="flex flex-col">
      <div className="flex gap-1.5 px-2 pb-1.5 pt-2">
        <Button
          variant="outline"
          className="h-[30px] flex-1 items-center gap-1.5 border-border/70 text-[11.5px]"
          onClick={handleCreate}
        >
          <Plus className="h-3.5 w-3.5" /> New session
        </Button>
        {onClose && (
          <Button
            variant="outline"
            size="icon"
            onClick={onClose}
            className="size-[30px] border-border/70"
          >
            <PanelLeftClose className="h-3.5 w-3.5" />
          </Button>
        )}
      </div>
      <div className="px-2 pb-2">
        <div
          className={cn(
            "flex h-7 items-center gap-1.5 rounded-[6px] px-2",
            "bg-foreground/[0.035] text-[11px] text-foreground/70",
            "transition-colors focus-within:bg-foreground/[0.055]",
          )}
        >
          <Search size={12} className="shrink-0 text-muted-foreground/55" />
          <input
            ref={searchRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="min-w-0 flex-1 bg-transparent p-0 outline-none placeholder:text-muted-foreground/45"
            placeholder="Search"
          />
          {query ? (
            <X
              size={12}
              className="shrink-0 cursor-pointer text-muted-foreground hover:text-foreground"
              onClick={() => setQuery("")}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
};

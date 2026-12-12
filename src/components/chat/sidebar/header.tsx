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
      <div className="flex border-b border-border/50 p-2 gap-2">
        <Button
          variant="outline"
          className="flex-1 items-center"
          onClick={handleCreate}
        >
          <Plus className="h-4 w-4" /> New Session
        </Button>
        {onClose && (
          <Button variant="outline" size="icon" onClick={onClose}>
            <PanelLeftClose />
          </Button>
        )}
      </div>
      <div className="flex p-2 px-3 border-b border-border/50 bg-card/30">
        <div
          className={cn(
            "flex-1 flex flex-row gap-2 items-center",
            "text-foreground/70 text-sm rounded-md",
          )}
        >
          <Search size={16} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="outline-none flex-1 p-1 "
            placeholder="Search sessions..."
          />
          {query && (
            <X
              size={16}
              className="cursor-pointer text-muted-foreground hover:text-foreground"
              onClick={() => setQuery("")}
            />
          )}
        </div>
      </div>
    </div>
  );
};

import type { RefObject } from "react";
import { NotebookPen, Plus, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import type { MemoryMode } from "@/lib/memory/types";

interface MemoryHeaderProps {
  query: string;
  onQueryChange: (query: string) => void;
  searchRef?: RefObject<HTMLInputElement | null>;
  mode: MemoryMode;
  onModeChange: (mode: MemoryMode) => void;
  pendingCount: number;
  onAdd: () => void;
}

export const MemoryHeader = ({
  query,
  onQueryChange,
  searchRef,
  mode,
  onModeChange,
  pendingCount,
  onAdd,
}: MemoryHeaderProps) => (
  <header className="flex flex-col gap-3">
    <div className="flex flex-wrap items-start gap-3">
      <div className="flex min-w-0 flex-1 items-start gap-2">
        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
          <NotebookPen className="size-4" />
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-heading text-xl leading-none font-medium">Memory</h1>
            {pendingCount > 0 ? (
              <Badge>{pendingCount} pending</Badge>
            ) : null}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            What Art knows about you. Local, editable, and yours to remove.
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          <Switch
            checked={mode !== "off"}
            onCheckedChange={(checked: boolean) =>
              onModeChange(checked ? "auto" : "off")
            }
            aria-label="Memory on"
          />
          {mode === "off" ? "Off" : mode === "ask" ? "Ask first" : "On"}
        </label>
        <Button type="button" size="sm" onClick={onAdd}>
          <Plus />
          Add
        </Button>
      </div>
    </div>

    <div className="relative">
      <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
      <Input
        ref={searchRef}
        value={query}
        onChange={(event) => onQueryChange(event.target.value)}
        placeholder="Search memory..."
        aria-label="Search memory"
        className="pl-8"
      />
    </div>
  </header>
);

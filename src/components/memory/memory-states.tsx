import { Brain, Plus, SearchX, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import type { MemoryFilter } from "@/lib/memory/query";

const FRAME =
  "flex flex-col items-center justify-center gap-3 rounded-xl border border-border/50 bg-card px-6 py-14 text-center";

interface MemoryEmptyLibraryProps {
  onAdd: () => void;
}

/** No items at all: explain how the notebook fills. */
export const MemoryEmptyLibrary = ({ onAdd }: MemoryEmptyLibraryProps) => (
  <div className={FRAME}>
    <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
      <Brain className="size-5" />
    </span>
    <div>
      <h2 className="text-sm font-medium">Nothing remembered yet</h2>
      <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
        Memories appear here when you tell Art something worth keeping. You can
        also add one yourself.
      </p>
    </div>
    <Button type="button" size="sm" onClick={onAdd}>
      <Plus />
      Add a memory
    </Button>
  </div>
);

interface MemoryFilteredEmptyProps {
  filter: MemoryFilter;
  query: string;
  onClear: () => void;
}

/** Items exist, but not for this search or filter. */
export const MemoryFilteredEmpty = ({
  filter,
  query,
  onClear,
}: MemoryFilteredEmptyProps) => (
  <div className={FRAME}>
    <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
      <SearchX className="size-5" />
    </span>
    <div>
      <h2 className="text-sm font-medium">
        {filter === "pending" ? "Nothing to review" : "No memories match"}
      </h2>
      <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
        {filter === "pending"
          ? "New sensitive or ask-first captures will wait here for your review."
          : query
            ? `Nothing matches “${query}”. Try a different search or filter.`
            : "Try a different filter."}
      </p>
    </div>
    {filter !== "pending" || query ? (
      <Button type="button" size="sm" variant="outline" onClick={onClear}>
        Clear filters
      </Button>
    ) : null}
  </div>
);

interface MemoryLoadingProps {
  label?: string;
}

export const MemoryLoading = ({ label = "Loading memory..." }: MemoryLoadingProps) => (
  <div className={FRAME}>
    <Spinner className="size-5 text-muted-foreground" />
    <p className="text-sm text-muted-foreground">{label}</p>
  </div>
);

interface MemoryErrorProps {
  message: string;
  onRetry: () => void;
}

export const MemoryError = ({ message, onRetry }: MemoryErrorProps) => (
  <div className={FRAME}>
    <span className="flex size-10 items-center justify-center rounded-full bg-destructive/10 text-destructive">
      <TriangleAlert className="size-5" />
    </span>
    <div>
      <h2 className="text-sm font-medium">Memory could not load</h2>
      <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
        {message}
      </p>
    </div>
    <Button type="button" size="sm" variant="outline" onClick={onRetry}>
      Try again
    </Button>
  </div>
);

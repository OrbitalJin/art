import { cn } from "@/lib/utils";
import type { MemoryCounts, MemoryFilter } from "@/lib/memory/query";
import { FILTERS } from "./labels";

interface MemoryFiltersProps {
  filter: MemoryFilter;
  onChange: (filter: MemoryFilter) => void;
  counts: MemoryCounts;
}

export const MemoryFilters = ({ filter, onChange, counts }: MemoryFiltersProps) => (
  <nav aria-label="Memory filters" className="flex flex-wrap items-center gap-1">
    {FILTERS.map((option) => {
      const selected = option.value === filter;
      return (
        <button
          key={option.value}
          type="button"
          aria-pressed={selected}
          onClick={() => onChange(option.value)}
          className={cn(
            "flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs transition-colors",
            "outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
            selected
              ? "bg-accent text-accent-foreground"
              : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
          )}
        >
          {option.label}
          <span className="tabular-nums text-muted-foreground">
            {counts[option.value]}
          </span>
        </button>
      );
    })}
  </nav>
);

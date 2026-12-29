import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { AtSign, Check, Search } from "lucide-react";
import { overlaySurfaceClassName } from "@/components/ui/overlay";
import { cn } from "@/lib/utils";

interface TagFilterDropdownProps {
  allTags: string[];
  selectedTags: string[];
  onTagToggle: (tag: string) => void;
  onClearAll: () => void;
  getTagCount: (tag: string) => number;
}

const SearchRow: React.FC<{
  value: string;
  onChange: (value: string) => void;
}> = ({ value, onChange }) => {
  const rowClassName = cn(
    "flex items-center gap-2 border-b border-border px-3 py-2",
  );

  const inputClassName = cn(
    "min-w-0 flex-1 bg-transparent text-xs text-foreground outline-none",
    "placeholder:text-content-secondary",
  );

  return (
    <div className={rowClassName}>
      <Search
        strokeWidth={1.75}
        className="size-3 shrink-0 text-content-secondary"
      />
      <input
        autoFocus
        placeholder="Search tags..."
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => event.stopPropagation()}
        className={inputClassName}
      />
    </div>
  );
};

interface TagRowProps {
  tag: string;
  count: number;
  selected: boolean;
  onToggle: () => void;
}

const TagRow: React.FC<TagRowProps> = ({ tag, count, selected, onToggle }) => {
  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onToggle();
    }
  };

  const rowClassName = cn(
    "flex h-7 cursor-pointer items-center gap-2 rounded-md px-2 text-xs outline-none transition-colors duration-150",
    "hover:bg-accent",
    "focus-visible:ring-2 focus-visible:ring-ring/50",
    selected
      ? "bg-accent text-foreground"
      : "text-content-secondary hover:text-foreground",
  );

  const checkClassName = cn(
    "size-3.5 shrink-0 text-primary transition-opacity duration-150",
    selected ? "opacity-100" : "opacity-0",
  );

  return (
    <div
      role="option"
      aria-selected={selected}
      tabIndex={0}
      onClick={onToggle}
      onKeyDown={handleKeyDown}
      className={rowClassName}
    >
      <Check strokeWidth={2.25} className={checkClassName} />
      <span className="min-w-0 flex-1 truncate">@{tag}</span>
      <span className="shrink-0 font-mono text-xs tabular-nums text-content-secondary">
        {count}
      </span>
    </div>
  );
};

const EmptyState: React.FC<{
  searching: boolean;
  onClearSearch: () => void;
}> = ({ searching, onClearSearch }) => {
  if (!searching) {
    return (
      <p className="px-3 py-4 text-center text-xs text-content-secondary">
        No tags available
      </p>
    );
  }

  return (
    <div className="flex flex-col items-center gap-1 px-3 py-4">
      <p className="text-xs text-content-secondary">No tags found</p>
      <Button
        variant="link"
        size="sm"
        className="h-auto p-0 text-xs"
        onClick={onClearSearch}
      >
        Clear search
      </Button>
    </div>
  );
};

const Footer: React.FC<{
  selectedCount: number;
  onClearAll: () => void;
}> = ({ selectedCount, onClearAll }) => {
  const footerClassName = cn(
    "flex items-center justify-between border-t border-border py-1 pl-2 pr-3",
  );

  const clearClassName = cn(
    "h-7 rounded-md px-2 text-xs text-content-secondary transition-colors duration-150",
    "hover:bg-destructive/10 hover:text-destructive",
  );

  return (
    <div className={footerClassName}>
      <Button
        variant="ghost"
        size="sm"
        className={clearClassName}
        onClick={onClearAll}
        disabled={selectedCount === 0}
      >
        Clear selection
      </Button>

      <span className="text-xs tabular-nums text-content-secondary">
        {selectedCount} selected
      </span>
    </div>
  );
};

export const TagFilterDropdown = ({
  allTags,
  selectedTags,
  onTagToggle,
  onClearAll,
  getTagCount,
}: TagFilterDropdownProps) => {
  const [searchQuery, setSearchQuery] = useState("");

  const filteredAndSortedTags = useMemo(() => {
    const filtered = allTags.filter((tag) =>
      tag.toLowerCase().includes(searchQuery.toLowerCase()),
    );

    return [
      ...filtered.filter((tag) => selectedTags.includes(tag)),
      ...filtered.filter((tag) => !selectedTags.includes(tag)),
    ];
  }, [allTags, searchQuery, selectedTags]);

  const hasTags = filteredAndSortedTags.length > 0;
  const hasSelection = selectedTags.length > 0;

  const triggerClassName = cn(
    "flex size-6 shrink-0 cursor-pointer select-none items-center justify-center",
    "rounded-md outline-none transition-colors duration-150",
    "hover:bg-accent hover:text-foreground active:bg-accent",
    "data-popup-open:bg-accent data-popup-open:text-foreground",
    "focus-visible:ring-2 focus-visible:ring-ring/50",
    hasSelection ? "text-primary" : "text-content-secondary",
  );

  const contentClassName = cn(
    "w-64 overflow-hidden rounded-xl p-0 shadow-none",
    overlaySurfaceClassName,
  );

  const clearSearch = () => setSearchQuery("");

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <button
            type="button"
            aria-label="Filter by tags"
            className={triggerClassName}
          />
        }
      >
        <AtSign strokeWidth={1.75} size={12} />
      </DropdownMenuTrigger>

      <DropdownMenuContent className={contentClassName} align="end">
        <SearchRow value={searchQuery} onChange={setSearchQuery} />

        <div
          role="listbox"
          aria-multiselectable
          className="flex max-h-64 flex-col gap-1 overflow-y-auto p-1"
        >
          {hasTags ? (
            filteredAndSortedTags.map((tag) => (
              <TagRow
                key={tag}
                tag={tag}
                count={getTagCount(tag)}
                selected={selectedTags.includes(tag)}
                onToggle={() => onTagToggle(tag)}
              />
            ))
          ) : (
            <EmptyState
              searching={searchQuery.length > 0}
              onClearSearch={clearSearch}
            />
          )}
        </div>

        <Footer selectedCount={selectedTags.length} onClearAll={onClearAll} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

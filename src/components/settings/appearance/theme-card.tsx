import {
  Copy,
  Download,
  MoreHorizontal,
  Pencil,
  Trash2,
} from "lucide-react";
import { memo } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ThemeGlobe } from "./theme-visuals";
import { cn } from "@/lib/utils";
import type { Theme } from "@/lib/theme/types";

interface Props {
  theme: Theme;
  selected: boolean;
  onSelect: (id: string) => void;
  onDuplicate: (theme: Theme) => void;
  onEdit?: (theme: Theme) => void;
  onExport?: (theme: Theme) => void;
  onDelete?: (theme: Theme) => void;
}

/**
 * One palette card. Selection lives on an inner button so the action menu can
 * sit beside it instead of being nested inside an interactive element.
 */
const ThemeCardImpl = ({
  theme,
  selected,
  onSelect,
  onDuplicate,
  onEdit,
  onExport,
  onDelete,
}: Props) => (
  <div
    className={cn(
      "group relative rounded-xl border transition-colors",
      selected
        ? "border-ring bg-card ring-2 ring-ring/20"
        : "border-border/60 bg-card hover:border-border",
    )}
  >
    <button
      type="button"
      aria-pressed={selected}
      aria-label={`Use the ${theme.name} theme`}
      onClick={() => onSelect(theme.id)}
      className="flex w-full cursor-pointer flex-col rounded-[inherit] p-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
    >
      <div className="flex justify-center gap-2.5 py-0.5">
        <ThemeGlobe tokens={theme.light} />
        <ThemeGlobe tokens={theme.dark} />
      </div>

      <div className="mt-2 flex min-w-0 items-center gap-1.5 pr-8 pl-0.5">
        <span
          className={cn(
            "truncate text-xs font-medium transition-colors group-hover:text-foreground",
            selected ? "text-foreground" : "text-content-secondary",
          )}
        >
          {theme.name}
        </span>
        {theme.builtin ? null : (
          <span className="shrink-0 rounded-sm bg-muted px-1 py-0.5 text-xs font-semibold text-content-secondary">
            Custom
          </span>
        )}
      </div>
    </button>

    <div
      className={cn(
        "absolute right-1.5 bottom-1.5 transition-opacity",
        selected
          ? "opacity-100"
          : "opacity-0 group-focus-within:opacity-100 group-hover:opacity-100",
      )}
    >
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon-xs"
              title="Theme actions"
              aria-label={`Actions for ${theme.name}`}
              className="size-6 text-content-secondary hover:bg-accent hover:text-foreground"
            />
          }
        >
          <MoreHorizontal />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-40">
          {onEdit ? (
            <DropdownMenuItem
              className="gap-2"
              onClick={() => onEdit(theme)}
            >
              <Pencil />
              Edit
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem
            className="gap-2"
            onClick={() => onDuplicate(theme)}
          >
            <Copy />
            Duplicate
          </DropdownMenuItem>
          {onExport ? (
            <DropdownMenuItem
              className="gap-2"
              onClick={() => onExport(theme)}
            >
              <Download />
              Export
            </DropdownMenuItem>
          ) : null}
          {onDelete ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                className="gap-2"
                onClick={() => onDelete(theme)}
              >
                <Trash2 />
                Delete
              </DropdownMenuItem>
            </>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  </div>
);

/**
 * Switching themes changes only the `selected` flag on two cards; memo keeps
 * the other eighteen (and their gradients and menus) out of the render.
 */
export const ThemeCard = memo(ThemeCardImpl);

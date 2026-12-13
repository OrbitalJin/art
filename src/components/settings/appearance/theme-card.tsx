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
        ? "border-ring bg-black/[0.035] ring-2 ring-ring/20 dark:bg-white/[0.05]"
        : "border-black/10 bg-black/[0.02] hover:border-black/20 hover:bg-black/[0.04] dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-white/20 dark:hover:bg-white/[0.06]",
    )}
  >
    <button
      type="button"
      aria-pressed={selected}
      aria-label={`Use the ${theme.name} theme`}
      onClick={() => onSelect(theme.id)}
      className="flex w-full cursor-pointer flex-col rounded-[inherit] p-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-black/20 dark:focus-visible:ring-white/30"
    >
      <div className="flex justify-center gap-2.5 py-0.5">
        <ThemeGlobe tokens={theme.light} />
        <ThemeGlobe tokens={theme.dark} />
      </div>

      <div className="mt-2 flex min-w-0 items-center gap-1.5 pr-8 pl-0.5">
        <span className="truncate text-xs font-medium text-black/80 dark:text-white/80">
          {theme.name}
        </span>
        {theme.builtin ? null : (
          <span className="shrink-0 rounded bg-black/5 px-1 py-0.5 text-[8px] font-semibold tracking-wide text-black/60 uppercase dark:bg-white/10 dark:text-white/60">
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
              className="size-6 text-black/40 hover:bg-black/5 hover:text-black/80 dark:text-white/40 dark:hover:bg-white/10 dark:hover:text-white/80"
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

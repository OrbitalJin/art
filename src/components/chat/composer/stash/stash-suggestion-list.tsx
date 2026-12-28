import { forwardRef, useImperativeHandle, type MouseEvent } from "react";
import {
  Braces,
  Plus,
  TextAlignStart,
  type LucideIcon,
} from "lucide-react";
import { Kbd, ShortcutHint } from "@/components/ui/kbd";
import { MOD_TOKEN } from "@/lib/shortcuts";
import { cn } from "@/lib/utils";
import {
  PickerGroup,
  PickerPanel,
  PickerRow,
  PickerScroll,
  SuggestionEmpty,
  useSuggestionNavigation,
} from "@/components/ui/suggestion-list";
import type { StashKind } from "@/lib/store/use-stash-store";
import type { StashSuggestionItem } from "./stash-suggestion";

export interface StashSuggestionListHandle {
  onKeyDown: (props: { event: KeyboardEvent }) => boolean;
}

export interface StashSuggestionListProps {
  items: StashSuggestionItem[];
  command: (item: StashSuggestionItem) => void;
  onCreate: () => void;
  onEdit: (item: StashSuggestionItem) => void;
  onDelete: (item: StashSuggestionItem) => void;
}

interface StashGroup {
  kind: StashKind;
  label: string;
  icon: LucideIcon;
  items: StashSuggestionItem[];
}

const GROUPS: ReadonlyArray<Omit<StashGroup, "items">> = [
  { kind: "template", label: "Templates", icon: Braces },
  { kind: "snippet", label: "Snippets", icon: TextAlignStart },
];

const groupItems = (items: StashSuggestionItem[]): StashGroup[] =>
  GROUPS.map((group) => ({
    ...group,
    items: items.filter((item) => item.kind === group.kind),
  })).filter((group) => group.items.length > 0);

const footerButtonClassName = cn(
  "inline-flex h-7 items-center gap-1.5 rounded-md px-1.5",
  "text-2xs font-medium text-content-secondary transition-colors",
  "hover:bg-accent hover:text-foreground",
  "disabled:pointer-events-none disabled:opacity-40",
);

const keyHintClassName =
  "h-[18px] min-w-[18px] rounded-sm px-1 text-2xs font-medium";

const keepFocus = (event: MouseEvent) => event.preventDefault();

/**
 * Inline stash picker for the composer. Positioning/mounting is handled by the
 * Tiptap suggestion plugin (`props.mount`); this owns the grouped list and
 * footer actions.
 */
export const StashSuggestionList = forwardRef<
  StashSuggestionListHandle,
  StashSuggestionListProps
>(({ items, command, onCreate, onEdit, onDelete }, ref) => {
  const groups = groupItems(items);
  const visible = groups.flatMap((group) => group.items);
  const navigation = useSuggestionNavigation(visible, command);
  const activeItem = visible[navigation.activeIndex];

  useImperativeHandle(ref, () => ({
    onKeyDown: ({ event }) => {
      const mod = event.metaKey || event.ctrlKey;
      if (activeItem && mod && event.key.toLowerCase() === "e") {
        onEdit(activeItem);
        return true;
      }
      if (
        activeItem &&
        mod &&
        (event.key === "Backspace" || event.key === "Delete")
      ) {
        onDelete(activeItem);
        return true;
      }
      return navigation.handleKeyDown({ event });
    },
  }));

  let index = 0;

  return (
    <PickerPanel data-stash-suggestion>
      {visible.length > 0 ? (
        <PickerScroll>
          {groups.map((group) => (
            <PickerGroup key={group.kind} label={group.label}>
              {group.items.map((item) => {
                const rowIndex = index;
                index += 1;

                return (
                  <PickerRow
                    key={item.id}
                    selected={rowIndex === navigation.activeIndex}
                    rowRef={navigation.registerRow(rowIndex)}
                    onHover={() => navigation.setSelectedIndex(rowIndex)}
                    onSelect={() => navigation.choose(rowIndex)}
                    icon={group.icon}
                    label={item.label}
                    meta={item.preview || undefined}
                  />
                );
              })}
            </PickerGroup>
          ))}
        </PickerScroll>
      ) : (
        <SuggestionEmpty message="No saved prompts match" />
      )}

      <div className="flex items-center gap-1 border-t border-border py-1 pl-3 pr-2">
        <span className="mr-auto flex items-center gap-1.5 text-2xs text-content-secondary">
          {activeItem ? (
            <>
              <Kbd className={keyHintClassName}>↵</Kbd>
              Insert
            </>
          ) : null}
        </span>
        <button
          type="button"
          aria-label="New saved prompt"
          className={footerButtonClassName}
          onMouseDown={keepFocus}
          onClick={onCreate}
        >
          <Plus strokeWidth={1.75} className="size-3" aria-hidden />
          New
        </button>
        <button
          type="button"
          disabled={!activeItem}
          className={footerButtonClassName}
          onMouseDown={keepFocus}
          onClick={() => {
            if (activeItem) onEdit(activeItem);
          }}
        >
          <ShortcutHint compact tokens={[MOD_TOKEN, "E"]} />
          Edit
        </button>
        <button
          type="button"
          disabled={!activeItem}
          className={cn(
            footerButtonClassName,
            "hover:bg-destructive/10 hover:text-destructive",
          )}
          onMouseDown={keepFocus}
          onClick={() => {
            if (activeItem) onDelete(activeItem);
          }}
        >
          <ShortcutHint compact tokens={[MOD_TOKEN, "⌫"]} />
          Delete
        </button>
      </div>
    </PickerPanel>
  );
});

StashSuggestionList.displayName = "StashSuggestionList";

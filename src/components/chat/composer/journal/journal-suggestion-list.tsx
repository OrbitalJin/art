import { forwardRef, useImperativeHandle } from "react";
import {
  Briefcase,
  Microscope,
  Pin,
  User,
  type LucideIcon,
} from "lucide-react";
import { formatDateAsAgo } from "@/lib/utils";
import { WORKSPACES, type Workspace } from "@/lib/store/journal/types";
import {
  PickerGroup,
  PickerPanel,
  PickerRow,
  PickerScroll,
  SuggestionEmpty,
  useSuggestionNavigation,
} from "@/components/ui/suggestion-list";
import type { JournalSuggestionItem } from "./journal-suggestion";

export interface JournalSuggestionListHandle {
  onKeyDown: (props: { event: KeyboardEvent }) => boolean;
}

export interface JournalSuggestionListProps {
  items: JournalSuggestionItem[];
  command: (item: JournalSuggestionItem) => void;
}

const MAX_ITEMS = 24;

interface JournalGroup {
  key: "pinned" | Workspace;
  label: string;
  icon: LucideIcon;
  items: JournalSuggestionItem[];
}

const WORKSPACE_GROUPS: Record<Workspace, { label: string; icon: LucideIcon }> = {
  work: { label: "Work", icon: Briefcase },
  personal: { label: "Personal", icon: User },
  research: { label: "Research", icon: Microscope },
};

const groupItems = (items: JournalSuggestionItem[]): JournalGroup[] => {
  const pinned = items.filter((item) => item.pinned);
  const unpinned = items.filter((item) => !item.pinned);
  const ordered = [...pinned, ...unpinned].slice(0, MAX_ITEMS);
  const groups: JournalGroup[] = [];

  const pinnedItems = ordered.filter((item) => item.pinned);
  if (pinnedItems.length > 0) {
    groups.push({
      key: "pinned",
      label: "Pinned",
      icon: Pin,
      items: pinnedItems,
    });
  }

  for (const workspace of WORKSPACES) {
    const entries = ordered.filter(
      (item) => !item.pinned && item.workspace === workspace,
    );
    if (entries.length === 0) continue;

    const { label, icon } = WORKSPACE_GROUPS[workspace];
    groups.push({ key: workspace, label, icon, items: entries });
  }

  return groups;
};

const formatWords = (count: number): string => {
  if (count === 0) return "Empty";
  const noun = count === 1 ? "word" : "words";
  return `${count.toLocaleString()} ${noun}`;
};

const metaOf = (item: JournalSuggestionItem): string =>
  `${formatDateAsAgo(item.lastViewedAt)} · ${formatWords(item.wordCount)}`;

/**
 * Inline journal picker for the composer. Positioning/mounting is handled by
 * the Tiptap suggestion plugin (`props.mount`); this owns the grouped list.
 */
export const JournalSuggestionList = forwardRef<
  JournalSuggestionListHandle,
  JournalSuggestionListProps
>(({ items, command }, ref) => {
  const groups = groupItems(items);
  const visible = groups.flatMap((group) => group.items);
  const navigation = useSuggestionNavigation(visible, command);

  useImperativeHandle(ref, () => ({
    onKeyDown: navigation.handleKeyDown,
  }));

  let index = 0;

  return (
    <PickerPanel data-journal-suggestion>
      {visible.length > 0 ? (
        <PickerScroll>
          {groups.map((group) => (
            <PickerGroup key={group.key} label={group.label}>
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
                    meta={metaOf(item)}
                  />
                );
              })}
            </PickerGroup>
          ))}
        </PickerScroll>
      ) : (
        <SuggestionEmpty message="No journal entries match" />
      )}
    </PickerPanel>
  );
});

JournalSuggestionList.displayName = "JournalSuggestionList";

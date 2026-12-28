import { forwardRef, useImperativeHandle } from "react";
import {
  Archive,
  CircleCheck,
  Cpu,
  GitBranch,
  Map,
  MessagesSquare,
  NotebookPen,
  PanelLeft,
  PanelRight,
  Paperclip,
  Pin,
  Settings,
  SquareCheck,
  SquarePen,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import {
  PickerGroup,
  PickerPanel,
  PickerRow,
  PickerScroll,
  SuggestionEmpty,
  useSuggestionNavigation,
} from "@/components/ui/suggestion-list";
import type { SlashCommand, SlashCommandId } from "./slash-commands";

export interface SlashCommandListHandle {
  onKeyDown: (props: { event: KeyboardEvent }) => boolean;
}

export interface SlashCommandListProps {
  items: SlashCommand[];
  command: (item: SlashCommand) => void;
}

const COMMAND_ICONS: Record<SlashCommandId, LucideIcon> = {
  btw: MessagesSquare,
  new: SquarePen,
  note: NotebookPen,
  task: SquareCheck,
  file: Paperclip,
  model: Cpu,
  tools: Wrench,
  plan: Map,
  branch: GitBranch,
  pin: Pin,
  archive: Archive,
  settle: CircleCheck,
  sidebar: PanelLeft,
  rail: PanelRight,
  settings: Settings,
};

const groupCommands = (items: SlashCommand[]) => {
  const groups: Array<{ label: string; items: SlashCommand[] }> = [];

  for (const item of items) {
    const existing = groups.find((group) => group.label === item.group);
    if (existing) {
      existing.items.push(item);
    } else {
      groups.push({ label: item.group, items: [item] });
    }
  }

  return groups;
};

/**
 * Inline command picker for the composer. Positioning/mounting is handled by
 * the Tiptap suggestion plugin (`props.mount`); this is purely the list.
 */
export const SlashCommandList = forwardRef<
  SlashCommandListHandle,
  SlashCommandListProps
>(({ items, command }, ref) => {
  const groups = groupCommands(items);
  const visible = groups.flatMap((group) => group.items);
  const navigation = useSuggestionNavigation(visible, command);

  useImperativeHandle(ref, () => ({
    onKeyDown: navigation.handleKeyDown,
  }));

  let index = 0;

  return (
    <PickerPanel data-slash-command>
      {visible.length > 0 ? (
        <PickerScroll>
          {groups.map((group) => (
            <PickerGroup key={group.label} label={group.label}>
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
                    icon={COMMAND_ICONS[item.id]}
                    label={item.label}
                    trigger={"trigger" in item ? item.trigger : undefined}
                    meta={item.description}
                  />
                );
              })}
            </PickerGroup>
          ))}
        </PickerScroll>
      ) : (
        <SuggestionEmpty message="No commands match" />
      )}
    </PickerPanel>
  );
});

SlashCommandList.displayName = "SlashCommandList";

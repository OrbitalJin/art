import { forwardRef, useImperativeHandle } from "react";
import {
  SuggestionEmpty,
  SuggestionHeader,
  SuggestionListbox,
  SuggestionMeta,
  SuggestionPanel,
  SuggestionRow,
  useSuggestionNavigation,
} from "@/components/ui/suggestion-list";
import type { SlashCommand } from "./slash-commands";

export interface SlashCommandListHandle {
  onKeyDown: (props: { event: KeyboardEvent }) => boolean;
}

export interface SlashCommandListProps {
  items: SlashCommand[];
  command: (item: SlashCommand) => void;
}

/**
 * Inline command picker for the composer. Positioning/mounting is handled by
 * the Tiptap suggestion plugin (`props.mount`); this is purely the list.
 */
export const SlashCommandList = forwardRef<
  SlashCommandListHandle,
  SlashCommandListProps
>(({ items, command }, ref) => {
  const navigation = useSuggestionNavigation(items, command);

  useImperativeHandle(ref, () => ({
    onKeyDown: navigation.handleKeyDown,
  }));

  const hasItems = items.length > 0;

  return (
    <SuggestionPanel data-slash-command>
      <SuggestionHeader label="Commands" />

      {hasItems ? (
        <SuggestionListbox>
          {items.map((item, index) => {
            const selected = index === navigation.activeIndex;

            return (
              <SuggestionRow
                key={item.id}
                selected={selected}
                rowRef={navigation.registerRow(index)}
                onHover={() => navigation.setSelectedIndex(index)}
                onSelect={() => navigation.choose(index)}
              >
                <span className="shrink-0 font-medium">/{item.id}</span>
                <SuggestionMeta>{item.description}</SuggestionMeta>
              </SuggestionRow>
            );
          })}
        </SuggestionListbox>
      ) : (
        <SuggestionEmpty message="No commands match" />
      )}
    </SuggestionPanel>
  );
});

SlashCommandList.displayName = "SlashCommandList";

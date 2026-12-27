import { Extension } from "@tiptap/core";
import { PluginKey } from "@tiptap/pm/state";
import { createSuggestionRenderer } from "../suggestion-renderer";
import Suggestion, { type SuggestionOptions } from "@tiptap/suggestion";
import { useJournalIndex } from "@/lib/store/journal/index-store";
import {
  JournalSuggestionList,
  type JournalSuggestionListProps,
} from "./journal-suggestion-list";
import type { Workspace } from "@/lib/store/journal/types";

/** A journal entry offered by the inline "#" picker. */
export interface JournalSuggestionItem {
  id: string;
  label: string;
  workspace: Workspace;
  pinned: boolean;
  lastViewedAt: number;
  wordCount: number;
}

/**
 * Live state of the journal picker, readable from the composer's key handler
 * so Enter is reserved for the picker only when it can select something.
 */
export interface JournalPickerState {
  active: boolean;
  count: number;
}

type PickerStateRef = { current: JournalPickerState };
type Item = JournalSuggestionItem;

export const JOURNAL_SUGGESTION_CHAR = "#";

const pluginKey = new PluginKey("journalSuggestion");

const getItems = (query: string): Item[] => {
  const pages = useJournalIndex.getState().pages;
  const needle = query.trim().toLowerCase();

  const matched = pages.filter((page) => {
    if (page.archived) return false;
    if (!needle) return true;
    return (
      page.title.toLowerCase().includes(needle) ||
      page.tags.some((tag) => tag.toLowerCase().includes(needle))
    );
  });

  return [...matched]
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .map((page) => ({
      id: page.id,
      label: page.title || "Untitled",
      workspace: page.workspace,
      pinned: Boolean(page.pinned),
      lastViewedAt: page.lastViewedAt,
      wordCount: page.wordCount,
    }));
};

/** Replace the typed query with a journal reference chip. */
const activate: NonNullable<SuggestionOptions<Item, Item>["command"]> = ({
  editor,
  range,
  props,
}) => {
  if (editor.isDestroyed) return;
  editor
    .chain()
    .focus()
    .insertContentAt(range, [
      { type: "journalRef", attrs: { id: props.id } },
      { type: "text", text: " " },
    ])
    .run();
};

const renderSuggestion = (stateRef: PickerStateRef) =>
  createSuggestionRenderer<Item, JournalSuggestionListProps>(
    JournalSuggestionList,
    (props) => ({ items: props.items, command: props.command }),
    stateRef,
  );

/**
 * Inline "#" journal picker for the composer: typing "#" suggests journal
 * entries and inserts the chosen one as a reference chip. Only fires at a word
 * boundary so it never triggers inside a URL fragment or a token like `foo#bar`.
 */
export const createJournalSuggestion = (stateRef: PickerStateRef) =>
  Extension.create({
    name: "journalSuggestion",
    addProseMirrorPlugins() {
      return [
        Suggestion<Item, Item>({
          editor: this.editor,
          char: JOURNAL_SUGGESTION_CHAR,
          pluginKey,
          items: ({ query }) => getItems(query),
          command: activate,
          render: renderSuggestion(stateRef),
          allow: ({ state, range }) => {
            const before = state.doc.textBetween(
              Math.max(0, range.from - 1),
              range.from,
              undefined,
              "\ufffc",
            );
            return before === "" || /\s/.test(before);
          },
        }),
      ];
    },
  });

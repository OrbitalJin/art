import { Extension } from "@tiptap/core";
import { PluginKey } from "@tiptap/pm/state";
import { ReactRenderer } from "@tiptap/react";
import Suggestion, {
  type SuggestionOptions,
  type SuggestionProps,
} from "@tiptap/suggestion";
import {
  SlashCommandList,
  type SlashCommandListHandle,
  type SlashCommandListProps,
} from "./slash-command-list";

/**
 * Built-in actions offered by the composer's inline "/" picker. Each entry is
 * data only; the composer owns what each id actually does.
 */
export const SLASH_COMMANDS = [
  {
    id: "new",
    label: "New chat",
    description: "Start a fresh chat session",
  },
  {
    id: "agent",
    label: "New agent",
    description: "Start a fresh agent session",
  },
  {
    id: "note",
    label: "New note",
    description: "Create a journal note",
  },
  {
    id: "task",
    label: "New task",
    description: "Add a task to the board",
  },
  {
    id: "settings",
    label: "Settings",
    description: "Open app settings",
  },
] as const;

export type SlashCommand = (typeof SLASH_COMMANDS)[number];
export type SlashCommandId = SlashCommand["id"];

/**
 * Live state of the slash picker, readable from the composer's key handler so
 * Enter is reserved for the picker only when it can actually select something.
 */
export interface SlashPickerState {
  active: boolean;
  count: number;
}

type Item = SlashCommand;
type Props = SuggestionProps<Item, Item>;
type PickerStateRef = { current: SlashPickerState };
type RunRef = { current: (id: SlashCommandId) => void };

export const SLASH_COMMAND_CHAR = "/";

const pluginKey = new PluginKey("slashCommands");

const getItems = (query: string): Item[] => {
  const needle = query.trim().toLowerCase();
  if (!needle) return [...SLASH_COMMANDS];

  return SLASH_COMMANDS.filter(
    (command) =>
      command.id.includes(needle) ||
      command.label.toLowerCase().includes(needle) ||
      command.description.toLowerCase().includes(needle),
  );
};

const renderSuggestion =
  (
    stateRef: PickerStateRef,
  ): NonNullable<SuggestionOptions<Item, Item>["render"]> =>
  () => {
    let component: ReactRenderer<
      SlashCommandListHandle,
      SlashCommandListProps
    > | null = null;
    let unmount: (() => void) | null = null;

    const listProps = (props: Props): SlashCommandListProps => ({
      items: props.items,
      command: props.command,
    });

    return {
      onStart: (props) => {
        stateRef.current = { active: true, count: props.items.length };
        component = new ReactRenderer<
          SlashCommandListHandle,
          SlashCommandListProps
        >(SlashCommandList, {
          props: listProps(props),
          editor: props.editor,
        });
        unmount = props.mount(component.element);
      },
      onUpdate: (props) => {
        stateRef.current = { active: true, count: props.items.length };
        component?.updateProps(listProps(props));
      },
      onExit: () => {
        stateRef.current = { active: false, count: 0 };
        unmount?.();
        unmount = null;
        component?.destroy();
        component = null;
      },
      onKeyDown: (props) => component?.ref?.onKeyDown(props) ?? false,
    };
  };

/**
 * Inline "/" command picker for the composer. It only fires at the start of a
 * line, deletes the typed "/query", and hands the chosen id to the composer to
 * execute via {@link RunRef}.
 */
export const createSlashCommands = (stateRef: PickerStateRef, runRef: RunRef) =>
  Extension.create({
    name: "slashCommands",
    addProseMirrorPlugins() {
      return [
        Suggestion<Item, Item>({
          editor: this.editor,
          char: SLASH_COMMAND_CHAR,
          pluginKey,
          items: ({ query }) => getItems(query),
          command: ({ editor, range, props }) => {
            if (editor.isDestroyed) return;
            editor.chain().focus().deleteRange(range).run();
            runRef.current(props.id);
          },
          render: renderSuggestion(stateRef),
          allow: ({ state, range }) => {
            const before = state.doc.textBetween(
              Math.max(0, range.from - 1),
              range.from,
              undefined,
              "\ufffc",
            );
            return before === "";
          },
        }),
      ];
    },
  });

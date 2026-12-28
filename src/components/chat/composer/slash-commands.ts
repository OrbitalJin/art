import { Extension } from "@tiptap/core";
import { PluginKey } from "@tiptap/pm/state";
import { createSuggestionRenderer } from "./suggestion-renderer";
import Suggestion from "@tiptap/suggestion";
import { SlashCommandList, type SlashCommandListProps } from "./slash-command-list";

interface SlashCommandEntry {
  id: string;
  group: string;
  label: string;
  description: string;
  /** Optional trigger key shown beside the label in the picker. */
  trigger?: string;
  /** Extra search terms for the inline picker filter. */
  keywords?: readonly string[];
}

/**
 * Built-in actions offered by the composer's inline "/" picker. Each entry is
 * data only; the composer owns what each id actually does.
 */
export const SLASH_COMMANDS = [
  {
    id: "btw",
    group: "Chat",
    label: "Side chat",
    description: "Ask aside without derailing this chat",
    trigger: "/btw",
    keywords: ["side", "aside", "quick", "btw"],
  },
  {
    id: "new",
    group: "Create",
    label: "New session",
    description: "Start a fresh session",
  },
  {
    id: "note",
    group: "Create",
    label: "New note",
    description: "Create a journal note",
  },
  {
    id: "task",
    group: "Create",
    label: "New task",
    description: "Add a task to the board",
  },
  {
    id: "file",
    group: "Create",
    label: "File",
    description: "Attach an image or PDF",
  },
  {
    id: "model",
    group: "Agent",
    label: "Model",
    description: "Open the model picker",
  },
  {
    id: "tools",
    group: "Agent",
    label: "Tools",
    description: "Open the tools in scope",
  },
  {
    id: "plan",
    group: "Agent",
    label: "Plan",
    description: "Open the plan rail",
  },
  {
    id: "branch",
    group: "Session",
    label: "Branch",
    description: "Branch this session into a copy",
  },
  {
    id: "pin",
    group: "Session",
    label: "Pin",
    description: "Pin or unpin this session",
  },
  {
    id: "archive",
    group: "Session",
    label: "Archive",
    description: "Archive or restore this session",
  },
  {
    id: "settle",
    group: "Session",
    label: "Settle",
    description: "Settle or reopen this session",
  },
  {
    id: "sidebar",
    group: "App",
    label: "Sidebar",
    description: "Show or hide the session sidebar",
  },
  {
    id: "rail",
    group: "App",
    label: "Rail",
    description: "Show or hide the inspector rail",
  },
  {
    id: "settings",
    group: "App",
    label: "Settings",
    description: "Open app settings",
  },
] as const satisfies readonly SlashCommandEntry[];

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
type PickerStateRef = { current: SlashPickerState };
type RunRef = { current: (id: SlashCommandId) => void };

export const SLASH_COMMAND_CHAR = "/";

const pluginKey = new PluginKey("slashCommands");

/** Filter the inline command list by label, id, trigger, or keywords. */
export const filterSlashCommands = (query: string): SlashCommand[] => {
  const needle = query.trim().toLowerCase();
  if (!needle) return [...SLASH_COMMANDS];

  return SLASH_COMMANDS.filter((command) => {
    const fields: string[] = [
      command.id,
      command.label,
      command.description,
      ...("trigger" in command && command.trigger ? [command.trigger] : []),
      ...("keywords" in command ? command.keywords : []),
    ];
    return fields.some((field) => field.toLowerCase().includes(needle));
  });
};

const getItems = (query: string): Item[] => filterSlashCommands(query);

const renderSuggestion = (stateRef: PickerStateRef) =>
  createSuggestionRenderer<Item, SlashCommandListProps>(
    SlashCommandList,
    (props) => ({ items: props.items, command: props.command }),
    stateRef,
  );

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

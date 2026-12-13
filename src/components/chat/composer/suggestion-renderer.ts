import { ReactRenderer } from "@tiptap/react";
import type {
  SuggestionKeyDownProps,
  SuggestionOptions,
  SuggestionProps,
} from "@tiptap/suggestion";

/** Live picker state, read by the composer so Enter only selects when shown. */
export interface PickerState {
  active: boolean;
  count: number;
}

export interface SuggestionListHandle {
  onKeyDown: (props: SuggestionKeyDownProps) => boolean;
}

/**
 * Shared renderer for the composer's inline pickers ("/", "#", ";"): the
 * suggestion plumbing is identical, only the list component and its props
 * differ.
 */
export const createSuggestionRenderer = <Item, ListProps extends { items: Item[] }>(
  List: React.ComponentType<ListProps> & {
    ref?: React.Ref<SuggestionListHandle | null>;
  },
  makeProps: (props: SuggestionProps<Item, Item>) => ListProps,
  stateRef: { current: PickerState },
): NonNullable<SuggestionOptions<Item, Item>["render"]> => () => {
  let component: ReactRenderer<SuggestionListHandle, ListProps> | null = null;
  let unmount: (() => void) | null = null;

  return {
    onStart: (props) => {
      stateRef.current = { active: true, count: props.items.length };
      component = new ReactRenderer<SuggestionListHandle, ListProps>(List as never, {
        props: makeProps(props),
        editor: props.editor,
      });
      unmount = props.mount(component.element);
    },
    onUpdate: (props) => {
      stateRef.current = { active: true, count: props.items.length };
      component?.updateProps(makeProps(props));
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

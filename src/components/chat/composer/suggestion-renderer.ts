import { ReactRenderer } from "@tiptap/react";
import type { Editor } from "@tiptap/core";
import type {
  SuggestionKeyDownProps,
  SuggestionMount,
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

const COMPOSER_DOCK_SELECTOR = "[data-composer-dock]";
const PICKER_GAP = 6;
const VIEWPORT_EDGE = 12;
const MIN_SPACE_ABOVE = 200;
const MAX_PANEL_HEIGHT = 354;

/**
 * Anchor a composer picker to the composer card rather than the caret: same
 * width, 6px above it, fixed to the viewport so the dock's overflow cannot clip
 * it. Flips below the dock when there is no room above.
 */
const positionComposerPicker = (element: HTMLElement, editor: Editor) => {
  const dock = editor.view.dom.closest<HTMLElement>(COMPOSER_DOCK_SELECTOR);
  if (!dock) return;

  const rect = dock.getBoundingClientRect();
  const width = Math.min(rect.width, window.innerWidth - VIEWPORT_EDGE * 2);
  const left = Math.min(
    Math.max(VIEWPORT_EDGE, rect.left),
    window.innerWidth - width - VIEWPORT_EDGE,
  );
  const spaceAbove = rect.top - PICKER_GAP - VIEWPORT_EDGE;
  const spaceBelow =
    window.innerHeight - rect.bottom - PICKER_GAP - VIEWPORT_EDGE;
  const placeAbove = spaceAbove >= MIN_SPACE_ABOVE;
  const available = placeAbove ? spaceAbove : spaceBelow;

  element.style.position = "fixed";
  element.style.left = `${left}px`;
  element.style.width = `${width}px`;
  element.style.setProperty(
    "--picker-max-height",
    `${Math.max(120, Math.min(MAX_PANEL_HEIGHT, available))}px`,
  );
  element.style.zIndex = "50";
  if (placeAbove) {
    element.style.top = "auto";
    element.style.bottom = `${window.innerHeight - rect.top + PICKER_GAP}px`;
  } else {
    element.style.bottom = "auto";
    element.style.top = `${rect.bottom + PICKER_GAP}px`;
  }
};

/** Mount a composer picker with the anchored placement above and return its reposition hook. */
export const mountComposerPicker = (
  element: HTMLElement,
  editor: Editor,
  mount: SuggestionMount,
) => {
  const reposition = () => positionComposerPicker(element, editor);
  const unmount = mount(element, { onPosition: reposition });
  reposition();
  return { unmount, reposition };
};

/**
 * Shared renderer for the composer's inline pickers ("#", "/"): the suggestion
 * plumbing is identical, only the list component and its props differ.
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
  let reposition: (() => void) | null = null;

  return {
    onStart: (props) => {
      stateRef.current = { active: true, count: props.items.length };
      component = new ReactRenderer<SuggestionListHandle, ListProps>(List as never, {
        props: makeProps(props),
        editor: props.editor,
      });
      const mounted = mountComposerPicker(
        component.element,
        props.editor,
        props.mount,
      );
      unmount = mounted.unmount;
      reposition = mounted.reposition;
    },
    onUpdate: (props) => {
      stateRef.current = { active: true, count: props.items.length };
      component?.updateProps(makeProps(props));
      reposition?.();
    },
    onExit: () => {
      stateRef.current = { active: false, count: 0 };
      unmount?.();
      unmount = null;
      reposition = null;
      component?.destroy();
      component = null;
    },
    onKeyDown: (props) => component?.ref?.onKeyDown(props) ?? false,
  };
};

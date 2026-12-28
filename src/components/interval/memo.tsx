import "@/styles/rich-editor.css";

import { EditorContent, useEditor } from "@tiptap/react";
import Placeholder from "@tiptap/extension-placeholder";
import { editorExtensions, editorProps } from "@/lib/editor/config";
import { useIntervalStore } from "@/lib/store/use-interval-store";
import { cn } from "@/lib/utils";

interface Props {
  className?: string;
}

export const Memo: React.FC<Props> = ({ className }) => {
  const setMemoContent = useIntervalStore((state) => state.setMemoContent);
  const content = useIntervalStore((state) => state.memoContent);
  const editor = useEditor({
    content,
    // Same extension list and `editorProps` as the journal editor, so the memo
    // renders and behaves identically (and `rich-editor focus:outline-none`
    // lands on the editable node, not the wrapper).
    extensions: [
      ...editorExtensions,
      Placeholder.configure({ placeholder: "Memo..." }),
    ],
    editorProps,
    immediatelyRender: true,
    onUpdate: ({ editor }) => {
      setMemoContent(editor.getHTML());
    },
  });
  return (
    <EditorContent
      editor={editor}
      className={cn("memo-editor min-h-0 flex-1 overflow-y-auto", className)}
    />
  );
};

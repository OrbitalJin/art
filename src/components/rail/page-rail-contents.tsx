import { useMemo, useState } from "react";
import { List } from "lucide-react";
import { usePageMarkdown } from "@/lib/store/journal/content-store";
import { useJournalEditor } from "@/contexts/note-editor-context";
import { RailDisclosure } from "./disclosure";
import { EmptyNote, Row } from "./rail-rows";

interface Heading {
  level: 1 | 2 | 3;
  text: string;
}

/** Parse ATX headings outside fenced code, enough for an outline. */
const parseHeadings = (markdown: string): Heading[] => {
  const headings: Heading[] = [];
  let fenced = false;

  for (const line of markdown.split("\n")) {
    const trimmed = line.trim();
    if (trimmed.startsWith("```")) {
      fenced = !fenced;
      continue;
    }
    if (fenced) continue;

    const match = /^(#{1,3})\s+(.+?)\s*#*\s*$/.exec(line);
    if (!match) continue;

    headings.push({
      level: match[1].length as 1 | 2 | 3,
      text: match[2]
        .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
        .replace(/[*_`]/g, "")
        .trim(),
    });
  }

  return headings;
};

const useHeadings = (pageId: string): Heading[] => {
  const markdown = usePageMarkdown(pageId);
  return useMemo(() => parseHeadings(markdown ?? ""), [markdown]);
};

export const ContentsSection: React.FC<{ pageId: string }> = ({ pageId }) => {
  const headings = useHeadings(pageId);
  const { editor } = useJournalEditor();
  const [active, setActive] = useState<number | null>(null);

  const jump = (index: number) => {
    setActive(index);
    const nodes = editor?.view.dom.querySelectorAll("h1, h2, h3");
    nodes?.[index]?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <RailDisclosure
      id="contents"
      icon={List}
      label="Contents"
      summary={
        headings.length > 0 ? `${headings.length} headings` : "none"
      }
    >
      {headings.length === 0 ? (
        <EmptyNote>Add headings to outline the page here.</EmptyNote>
      ) : (
        <div className="flex flex-col">
          {headings.map((heading, index) => (
            <Row
              key={`${heading.text}-${index}`}
              active={active === index}
              indent={heading.level - 1}
              onClick={() => jump(index)}
              className="min-h-6 py-0.5"
            >
              <span className="truncate">{heading.text}</span>
              <span className="ml-auto shrink-0 font-mono text-[9.5px] text-muted-foreground/40">
                H{heading.level}
              </span>
            </Row>
          ))}
        </div>
      )}
    </RailDisclosure>
  );
};

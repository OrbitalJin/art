import { useState } from "react";
import { SidebarHeader } from "@/components/journal/sidebar/header";
import { PageList } from "@/components/journal/sidebar/page/list";
import { SidebarFooter } from "@/components/journal/sidebar/footer";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";

interface Props {
  onClose: (open: boolean) => void;
}

export const SidebarContent: React.FC<Props> = ({ onClose }) => {
  const [query, setQuery] = useState<string>("");

  const selectedTags = useUIStateStore(
    (state) => state.journalState.selectedTags,
  );
  const setJournalState = useUIStateStore((state) => state.setJournalState);

  // The page rail edits the same tag filter, so it lives in the UI store
  // instead of this component's state.
  const setSelectedTags: React.Dispatch<
    React.SetStateAction<string[]>
  > = (value) => {
    setJournalState({
      selectedTags:
        typeof value === "function" ? value(selectedTags) : value,
    });
  };

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-xl">
      <SidebarHeader
        onClose={onClose}
        query={query}
        setQuery={setQuery}
        selectedTags={selectedTags}
        setSelectedTags={setSelectedTags}
      />
      <PageList query={query} selectedTags={selectedTags} />
      <SidebarFooter />
    </div>
  );
};

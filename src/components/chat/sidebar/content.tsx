import { useAttentionOwners } from "@/hooks/use-session-attention";
import { SidebarHeader } from "@/components/chat/sidebar/header";
import { SessionList } from "@/components/chat/sidebar/session/list";
import { useState } from "react";

/** One quiet line at the foot of the list: what wants you, across sessions. */
const AttentionFooter: React.FC = () => {
  const owners = useAttentionOwners();
  if (owners.length === 0) return null;

  return (
    <div className="flex shrink-0 items-center gap-2 border-t border-border/70 px-3 py-[7px] text-[9.5px] text-muted-foreground/60">
      <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-amber-500 ring-[3px] ring-amber-500/15" />
      {owners.length} {owners.length === 1 ? "session" : "sessions"} waiting on
      you
    </div>
  );
};

interface Props {
  onClose?: () => void;
  onSessionSwitch?: () => void;
}

export const SidebarContent: React.FC<Props> = ({
  onSessionSwitch,
  onClose,
}) => {
  const [query, setQuery] = useState<string>("");

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-xl">
      <SidebarHeader onClose={onClose} query={query} setQuery={setQuery} />
      <SessionList onSessionSwitch={onSessionSwitch} query={query} />
      <AttentionFooter />
    </div>
  );
};

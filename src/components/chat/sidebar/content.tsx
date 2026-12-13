import { useAttentionOwners } from "@/hooks/use-session-attention";
import { SidebarHeader } from "@/components/chat/sidebar/header";
import { SessionList } from "@/components/chat/sidebar/session/list";
import { sidebarFooterClassName } from "@/components/ui/sidebar";

/** One quiet line at the foot of the list: what wants you, across sessions. */
const AttentionFooter: React.FC = () => {
  const owners = useAttentionOwners();
  if (owners.length === 0) return null;

  return (
    <div className={sidebarFooterClassName}>
      <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-amber-500 ring-[3px] ring-amber-500/15" />
      {owners.length} {owners.length === 1 ? "session" : "sessions"} waiting on
      you
    </div>
  );
};

interface Props {
  onClose?: () => void;
  onSessionSwitch?: () => void;
  query: string;
  setQuery: (query: string) => void;
}

export const SidebarContent: React.FC<Props> = ({
  onSessionSwitch,
  onClose,
  query,
  setQuery,
}) => {
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-xl">
      <SidebarHeader onClose={onClose} query={query} setQuery={setQuery} />
      <SessionList onSessionSwitch={onSessionSwitch} query={query} />
      <AttentionFooter />
    </div>
  );
};

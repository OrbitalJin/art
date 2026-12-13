import { createSession } from "@/lib/store/session/commands";
import { SidebarHead, SidebarSearch } from "@/components/ui/sidebar";
import { useNavigate } from "react-router-dom";
import { useCallback } from "react";

interface Props {
  onClose?: () => void;
  query: string;
  setQuery: (query: string) => void;
}

export const SidebarHeader: React.FC<Props> = ({
  onClose,
  query,
  setQuery,
}) => {
  const navigate = useNavigate();

  const handleCreate = useCallback(() => {
    const id = createSession();
    navigate(`/session/${id}`);
  }, [navigate]);

  return (
    <div className="flex flex-col">
      <SidebarHead label="Sessions" onClose={onClose} />

      <div className="px-2.5 pb-2.5 pt-2">
        <SidebarSearch
          value={query}
          onChange={setQuery}
          placeholder="Search sessions"
          onAdd={handleCreate}
          addLabel="New session"
        />
      </div>
    </div>
  );
};

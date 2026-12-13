import { useSearchParams } from "react-router-dom";
import type { View } from "@/lib/store/tasks/types";

const VIEWS: readonly View[] = ["stream", "board", "calendar"];

const DEFAULT_VIEW: View = "stream";

const parseView = (raw: string | null): View =>
  VIEWS.includes(raw as View) ? (raw as View) : DEFAULT_VIEW;

/**
 * The tasks view lives in the URL (`?view=board`) so a link is shareable and
 * the route is the single source of truth — the streaming page and the
 * floating chrome both read it the same way.
 */
export const useTasksView = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const view = parseView(searchParams.get("view"));

  const setView = (next: View) => {
    setSearchParams(
      (prev) => {
        const params = new URLSearchParams(prev);
        params.set("view", next);
        return params;
      },
      { replace: true },
    );
  };

  return { view, setView };
};

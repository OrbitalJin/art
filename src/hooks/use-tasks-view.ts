import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import type { View } from "@/lib/store/tasks/types";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";

const VIEWS: readonly View[] = ["stream", "board", "calendar"];

const parseView = (raw: string | null): View | null =>
  VIEWS.includes(raw as View) ? (raw as View) : null;

/**
 * The tasks view lives in the URL (`?view=board`) so a link is shareable, and
 * the saved view backs it up: arriving at a bare `/tasks` keeps the last view
 * instead of dropping to the default. The route still wins when it names one.
 */
export const useTasksView = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const savedView = useUIStateStore((state) => state.tasksState.view);
  const setTasksState = useUIStateStore((state) => state.setTasksState);

  const fromUrl = parseView(searchParams.get("view"));
  const view = fromUrl ?? savedView;

  // A deep link shows its view for this visit and becomes the saved default,
  // so the header keeps that view once a plain `/tasks` link drops the query.
  useEffect(() => {
    if (fromUrl && fromUrl !== savedView) setTasksState({ view: fromUrl });
  }, [fromUrl, savedView, setTasksState]);

  const setView = (next: View) => {
    setTasksState({ view: next });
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

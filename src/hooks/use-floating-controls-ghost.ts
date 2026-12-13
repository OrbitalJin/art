import { useLocation } from "react-router-dom";
import { useTasksView } from "@/hooks/use-tasks-view";

/** The route whose board and calendar views run into the floating controls' corners. */
const TASKS_ROUTE = "/tasks";

const isWithin = (pathname: string, base: string) =>
  pathname === base || pathname.startsWith(`${base}/`);

/**
 * Whether the floating chrome pill and the sidebar toggle should fade out until
 * the pointer reaches their corner.
 *
 * Most pages keep them visible so the page never looks empty. Tasks is the
 * exception: its board and calendar views run into the corners, so the controls
 * ghost there. The stream view leaves the corners clear, so they stay visible.
 */
export const useFloatingControlsGhost = (): boolean => {
  const { pathname } = useLocation();
  const { view } = useTasksView();

  if (!isWithin(pathname, TASKS_ROUTE)) return false;
  return view !== "stream";
};

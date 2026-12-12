import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate, useParams } from "react-router-dom";
import { Layout } from "@/layout/layout";
import { useAppearanceEffects } from "./hooks/use-appearance-effects";
import { useRestoreFolderScope } from "./hooks/use-restore-folder-scope";
import { useArtKeys } from "./hooks/use-art-keys";
import { Spinner } from "@/components/ui/spinner";

const Chat = lazy(() =>
  import("@/pages/chat").then((m) => ({ default: m.Chat })),
);
const Journal = lazy(() =>
  import("@/pages/journal").then((m) => ({ default: m.Journal })),
);
const Tasks = lazy(() =>
  import("@/pages/tasks").then((m) => ({ default: m.Tasks })),
);
const Interval = lazy(() =>
  import("@/pages/interval").then((m) => ({ default: m.Interval })),
);

/**
 * Old links carried the mode in the path (`/session/chat/:id`). There is one
 * session surface now, so drop the segment and keep the id.
 */
const LegacySessionRedirect = () => {
  const { sessionId } = useParams<{ sessionId: string }>();
  return <Navigate to={sessionId ? `/session/${sessionId}` : "/session"} replace />;
};

export default function App() {
  useAppearanceEffects();
  useRestoreFolderScope();
  useArtKeys();

  return (
    <BrowserRouter>
      <Layout>
        <Suspense
          fallback={
            <div className="flex-1 flex items-center justify-center">
              <Spinner className="size-8" />
            </div>
          }
        >
          <Routes>
            <Route path="/" element={<Navigate to="/session" replace />} />
            <Route path="/session" element={<Chat />} />
            <Route path="/session/:sessionId" element={<Chat />} />
            <Route
              path="/session/:legacyType/:sessionId"
              element={<LegacySessionRedirect />}
            />
            <Route path="/journal" element={<Journal />} />
            <Route path="/journal/:pageId" element={<Journal />} />
            <Route path="/tasks" element={<Tasks />} />
            <Route path="/interval" element={<Interval />} />
          </Routes>
        </Suspense>
      </Layout>
    </BrowserRouter>
  );
}

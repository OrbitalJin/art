import "./styles/index.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import { ThemeProvider, initializeTheme } from "@/contexts/theme-context.tsx";
import { ChatProvider } from "./contexts/chat-context.tsx";
import { hydrateSessions } from "@/lib/store/session/commands";
import { hydrateJournal } from "@/lib/store/journal/commands";
import { initTray } from "@/lib/tray";
import { initToastNotifications } from "@/lib/notifications/toast-bridge";

void hydrateSessions();
void hydrateJournal();
void initTray();
void initToastNotifications();

initializeTheme();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider>
      <ChatProvider>
        <App />
      </ChatProvider>
    </ThemeProvider>
  </StrictMode>,
);

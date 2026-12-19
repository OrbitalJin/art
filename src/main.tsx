import "./styles/index.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import { BootGate } from "./components/boot-gate.tsx";
import { ThemeProvider, initializeTheme } from "@/contexts/theme-context.tsx";
import { ChatProvider } from "./contexts/chat-context.tsx";
import { hydrateSessions } from "@/lib/store/session/commands";
import { hydrateJournal } from "@/lib/store/journal/commands";
import { ensureMemoryReady } from "@/lib/memory/store";
import { initTray } from "@/lib/tray";
import { initToastNotifications } from "@/lib/notifications/toast-bridge";
import { applyInterfaceScale } from "@/lib/interface-scale";

void hydrateSessions();
void hydrateJournal();
// Hydrate once at boot so expired events archive even if the Memory page is
// never opened. The call is idempotent after the first read.
void ensureMemoryReady();
void initTray();
void initToastNotifications();

initializeTheme();

const bootstrap = () => {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <ThemeProvider>
        <BootGate>
          <ChatProvider>
            <App />
          </ChatProvider>
        </BootGate>
      </ThemeProvider>
    </StrictMode>,
  );
};

// Zoom before first paint: it scales fixed-px chrome that the root font size
// cannot reach, and applying it up front avoids a flash at 100%.
void applyInterfaceScale().finally(bootstrap);

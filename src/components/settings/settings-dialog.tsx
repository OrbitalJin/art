import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

import {
  DatabaseBackup,
  Palette,
  UserCircle,
  MessageCircle,
  RotateCcw,
} from "lucide-react";
import { ChatSettingsTab } from "./tabs/chat";
import { IdentitiesSettingsTab } from "./tabs/identities";
import { AppearanceSettingTab } from "./tabs/appearance";
import { DataSettingsTab } from "./tabs/data";
import { getVersion } from "@tauri-apps/api/app";
import { useEffect, useState } from "react";
import { Button } from "../ui/button";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import { useAppearanceStore } from "@/lib/store/use-appearance-store";
import { useThemeStore } from "@/lib/store/use-theme-store";
import { flushPersistedWrites } from "@/lib/store/persisted-storage";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

function AppVersion() {
  const [version, setVersion] = useState<string | null>(null);
  useEffect(() => {
    let mounted = true;

    async function loadVersion() {
      try {
        const appVersion = await getVersion();
        if (mounted) {
          setVersion(appVersion);
        }
      } catch (error) {
        console.error("Failed to get app version:", error);
        if (mounted) {
          setVersion("Unknown");
        }
      }
    }

    void loadVersion();

    return () => {
      mounted = false;
    };
  }, []);

  return (
    <p className="text-sm text-muted-foreground">
      {version ? `v${version}` : "Loading version..."}
    </p>
  );
}

const TABS = [
  {
    value: "chat",
    label: "Chat",
    icon: MessageCircle,
    component: ChatSettingsTab,
  },
  {
    value: "identities",
    label: "Identities",
    icon: UserCircle,
    component: IdentitiesSettingsTab,
  },
  {
    value: "appearance",
    label: "Appearance",
    icon: Palette,
    component: AppearanceSettingTab,
  },
  {
    value: "data",
    label: "Data",
    icon: DatabaseBackup,
    component: DataSettingsTab,
  },
];

export const SettingsDialog = () => {
  const resetSettings = useSettingsStore((state) => state.resetSettings);
  const settingsOpen = useUIStateStore((state) => state.settingsDialogOpen);
  const setSettingsOpen = useUIStateStore(
    (state) => state.setSettingsDialogOpen,
  );
  const [tab, setTab] = useState("chat");

  const [showResetDialog, setShowResetDialog] = useState(false);
  const handleReset = async () => {
    resetSettings();
    useAppearanceStore.getState().reset();
    useThemeStore.getState().resetThemes();
    setShowResetDialog(false);
    toast.success("Settings reset to defaults");
    // The defaults must reach disk before the reload re-reads them.
    await flushPersistedWrites();
    window.location.reload();
  };
  return (
    <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
      <DialogContent
        className={cn(
          "flex flex-col gap-0 overflow-hidden p-0",
          tab === "appearance" ? "h-[85vh] sm:max-w-2xl" : "max-h-[85vh]",
        )}
      >
        <DialogHeader className="border-b px-6 py-4">
          <DialogTitle className="text-xl">Settings</DialogTitle>
          <DialogDescription>Manage your preferences.</DialogDescription>
        </DialogHeader>

        <Tabs
          value={tab}
          onValueChange={setTab}
          className="flex min-h-0 flex-1 flex-col gap-0"
        >
          <div className="border-b bg-muted/40 p-2">
            <TabsList className="w-full justify-start gap-6 bg-transparent p-0">
              {TABS.map((tab) => (
                <TabsTrigger key={tab.value} value={tab.value}>
                  <div className="flex items-center gap-2">
                    <tab.icon className="h-4 w-4" />
                    {tab.label}
                  </div>
                </TabsTrigger>
              ))}
            </TabsList>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {TABS.map((tab) => (
              <TabsContent
                key={tab.value}
                value={tab.value}
                className="m-0 space-y-4 p-6"
              >
                <tab.component />
              </TabsContent>
            ))}
          </div>
        </Tabs>

        <DialogFooter className="border-t px-6 py-3">
          <div className="flex flex-row items-center justify-between flex-1">
            <ConfirmDialog
              open={showResetDialog}
              onOpenChange={setShowResetDialog}
              trigger={
                <Button
                  variant="ghost"
                  size="icon"
                  className="opacity-35 hover:opacity-100 hover:text-destructive"
                >
                  <RotateCcw />
                </Button>
              }
              title="Reset to Factory?"
              description="This will permanently erase all your settings and restore defaults. This action cannot be undone."
              confirmLabel="Reset"
              onConfirm={handleReset}
            />
            <div />
            <AppVersion />
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

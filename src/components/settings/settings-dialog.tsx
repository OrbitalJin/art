import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";

import {
  NotebookPen,
  DatabaseBackup,
  Palette,
  UserCircle,
  MessageCircle,
} from "lucide-react";
import { ChatSettingsTab } from "./tabs/chat";
import { IdentitiesSettingsTab } from "./tabs/identities";
import { AppearanceSettingTab } from "./tabs/appearance";
import { MemorySettingsTab } from "./tabs/memory";
import { SystemSettingsTab } from "./tabs/system";
import { useState } from "react";
import { ModelPickerDialog } from "@/components/models/model-picker-dialog";
import { useMemoryStore } from "@/lib/memory/store";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";
import { cn } from "@/lib/utils";

const TABS = [
  {
    value: "chat",
    label: "Chat",
    icon: MessageCircle,
    component: ChatSettingsTab,
  },
  {
    value: "memory",
    label: "Memory",
    icon: NotebookPen,
    component: MemorySettingsTab,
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
    value: "system",
    label: "System",
    icon: DatabaseBackup,
    component: SystemSettingsTab,
  },
];

export const SettingsDialog = () => {
  const settingsOpen = useUIStateStore((state) => state.settingsDialogOpen);
  const setSettingsOpen = useUIStateStore(
    (state) => state.setSettingsDialogOpen,
  );
  const pickerOpen = useUIStateStore(
    (state) => state.settingsModelPickerOpen,
  );
  const setPickerOpen = useUIStateStore(
    (state) => state.setSettingsModelPickerOpen,
  );
  const defaultModel = useSettingsStore((state) => state.defaultModel);
  const setDefaultModel = useSettingsStore((state) => state.setDefaultModel);
  const memoryPending = useMemoryStore(
    (state) => state.items.filter((entry) => entry.status === "pending").length,
  );
  const [tab, setTab] = useState("chat");

  return (
    <>
      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogContent
          className={cn(
            "flex h-[85vh] flex-col gap-0 overflow-hidden p-0",
            "sm:max-w-2xl",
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
              <TabsList className="h-auto w-full flex-wrap justify-start gap-1 bg-transparent p-0">
                {TABS.map((entry) => (
                  <TabsTrigger
                    key={entry.value}
                    value={entry.value}
                    className="flex-none px-2.5"
                  >
                    <div className="flex items-center gap-2">
                      <entry.icon className="h-4 w-4" />
                      {entry.label}
                      {entry.value === "memory" && memoryPending > 0 ? (
                        <span className="rounded-full bg-muted px-1.5 font-mono text-3xs leading-4 tabular-nums text-muted-foreground">
                          {memoryPending}
                        </span>
                      ) : null}
                    </div>
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>

            <div className="scroll-fade-y min-h-0 flex-1 overflow-y-auto">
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
        </DialogContent>
      </Dialog>

      <ModelPickerDialog
        open={pickerOpen}
        onOpenChange={(open) => {
          setPickerOpen(open);
          if (!open) setSettingsOpen(true);
        }}
        value={defaultModel}
        onSelect={setDefaultModel}
      />
    </>
  );
};

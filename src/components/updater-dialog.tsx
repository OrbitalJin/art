import { useCallback, useState } from "react";
import { CloudDownload, ScrollText } from "lucide-react";

import { useUIStateStore } from "@/lib/store/use-ui-state-store";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { UpdateTab } from "./update/update-tab";
import { ChangelogTab } from "./update/changelog-tab";
import { useAppUpdater } from "@/hooks/use-app-updater";

export const UpdaterDialog = () => {
  const open = useUIStateStore((state) => state.updateDialogOpen);
  const setOpen = useUIStateStore((state) => state.setUpdateDialogOpen);
  const setUpdateAvailable = useUIStateStore(
    (state) => state.setUpdateAvailable,
  );
  const [tab, setTab] = useState("update");

  // Background check at launch. When an update turns up, flag it for the menu
  // badge and surface the dialog — driven by the check's result rather than an
  // effect that mirrors `status` back into the store.
  const onAvailable = useCallback(() => {
    setUpdateAvailable(true);
    setOpen(true);
  }, [setUpdateAvailable, setOpen]);

  useAppUpdater(true, onAvailable);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="flex max-h-[85vh] flex-col gap-0 overflow-hidden rounded-2xl p-0">
        <DialogHeader className="shrink-0 border-b bg-muted/20 px-6 py-5">
          <DialogTitle>Updates</DialogTitle>
          <DialogDescription className="mt-1">
            Check for app updates and review recent changes.
          </DialogDescription>
        </DialogHeader>

        <Tabs
          value={tab}
          onValueChange={setTab}
          className="flex h-full min-h-0 flex-col gap-0"
        >
          <div className="border-b p-2">
            <TabsList className="flex flex-row w-full bg-transparent!">
              <TabsTrigger value="update">
                <CloudDownload /> Update
              </TabsTrigger>
              <TabsTrigger value="changelog">
                <ScrollText /> Changelog
              </TabsTrigger>
            </TabsList>
          </div>

          <div className="overflow-y-auto">
            <TabsContent
              value="update"
              className="mt-0 flex min-h-0 flex-1 flex-col"
            >
              <UpdateTab enabled={open && tab === "update"} />
            </TabsContent>

            <TabsContent
              value="changelog"
              className="mt-0 flex min-h-0 flex-1 flex-col"
            >
              <ChangelogTab enabled={open && tab === "changelog"} />
            </TabsContent>
          </div>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
};

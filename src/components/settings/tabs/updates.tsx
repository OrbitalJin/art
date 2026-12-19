import { useState } from "react";
import { CloudDownload, ScrollText } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Changelog } from "@/components/update/changelog";
import { UpdateStatus } from "@/components/update/update-status";
import { SettingsPage } from "./settings-layout";

export const UpdatesSettingsTab = () => {
  const [tab, setTab] = useState("update");

  return (
    <SettingsPage
      title="Updates"
      description="Check for app updates and review recent changes."
    >
      <Tabs
        value={tab}
        onValueChange={setTab}
        className="flex flex-col gap-4"
      >
        <TabsList className="self-start bg-muted/50">
          <TabsTrigger value="update">
            <CloudDownload /> Update
          </TabsTrigger>
          <TabsTrigger value="changelog">
            <ScrollText /> Changelog
          </TabsTrigger>
        </TabsList>

        <TabsContent value="update" className="mt-0">
          <UpdateStatus enabled={tab === "update"} />
        </TabsContent>

        <TabsContent value="changelog" className="mt-0">
          <Changelog enabled={tab === "changelog"} />
        </TabsContent>
      </Tabs>
    </SettingsPage>
  );
};

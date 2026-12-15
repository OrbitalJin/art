import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { revealItemInDir } from "@tauri-apps/plugin-opener";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { exportBackup } from "@/lib/backup/export";
import { purgeSessions } from "@/lib/store/session/commands";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";
import { pickJsonFile } from "@/lib/transfer/file";
import { importPageFile } from "@/lib/transfer/page";
import { importSessionFile } from "@/lib/transfer/session";
import {
  SettingRow,
  SettingsCard,
  SettingsPage,
  SettingsSection,
} from "./settings-layout";

const formatBytes = (bytes: number): string => {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export const DataSettingsTab = () => {
  const [includeKeys, setIncludeKeys] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState<"session" | "page" | null>(null);
  const setSettingsOpen = useUIStateStore(
    (state) => state.setSettingsDialogOpen,
  );
  const navigate = useNavigate();

  const handleClearHistory = async () => {
    await purgeSessions();
    toast.success("Chat history cleared");
  };

  const importFailed = (error: unknown) => {
    toast.error("Import failed", {
      description:
        error instanceof Error ? error.message : "Could not read that file.",
    });
  };

  const handleImportSession = async () => {
    setImporting("session");
    try {
      const picked = await pickJsonFile();
      if (!picked) return;

      const { id, title } = await importSessionFile(picked.text);
      toast.success("Session imported", { description: title });
      setSettingsOpen(false);
      navigate(`/session/${id}`);
    } catch (error) {
      importFailed(error);
    } finally {
      setImporting(null);
    }
  };

  const handleImportPage = async () => {
    setImporting("page");
    try {
      const picked = await pickJsonFile();
      if (!picked) return;

      const { id, title } = await importPageFile(picked.text);
      toast.success("Page imported", { description: title });
      setSettingsOpen(false);
      navigate(`/journal/${id}`);
    } catch (error) {
      importFailed(error);
    } finally {
      setImporting(null);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const result = await exportBackup({ includeKeys });
      if (!result) return;

      toast.success("Backup saved", {
        description: `${result.files} files, ${formatBytes(result.bytes)}`,
        action: {
          label: "Show in folder",
          onClick: () => void revealItemInDir(result.path),
        },
      });
    } catch (error) {
      toast.error("Backup failed", {
        description:
          error instanceof Error
            ? error.message
            : "Could not write the backup file.",
      });
    } finally {
      setExporting(false);
    }
  };

  return (
    <SettingsPage
      title="Data"
      description="Back up, import or clear what Art stores on this machine."
    >
      <SettingsSection
        title="Backup"
        description="One zip with your sessions, journal, tasks, prompts and settings. Caches, cookies, logs and attachment files are left out."
      >
        <SettingsCard>
          <SettingRow
            title="Back up data"
            description="Pick where to save the zip. Nothing leaves your machine."
          >
            <Button
              type="button"
              size="sm"
              disabled={exporting}
              onClick={() => void handleExport()}
            >
              {exporting ? <Spinner /> : null}
              {exporting ? "Backing up…" : "Back up"}
            </Button>
          </SettingRow>

          <SettingRow
            title="Include API keys"
            description="Off keeps your keys out of the zip. Turn on only when restoring on another machine."
          >
            <Switch
              checked={includeKeys}
              onCheckedChange={setIncludeKeys}
              aria-label="Include API keys"
            />
          </SettingRow>
        </SettingsCard>
      </SettingsSection>

      <SettingsSection
        title="Import"
        description="Bring in a file exported from Art on this or another machine."
      >
        <SettingsCard>
          <SettingRow
            title="Import session"
            description="Adds the conversation and opens it."
          >
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={importing !== null}
              onClick={() => void handleImportSession()}
            >
              {importing === "session" ? <Spinner /> : null}
              {importing === "session" ? "Importing…" : "Choose file"}
            </Button>
          </SettingRow>

          <SettingRow
            title="Import page"
            description="Adds the page to the current workspace and opens it."
          >
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={importing !== null}
              onClick={() => void handleImportPage()}
            >
              {importing === "page" ? <Spinner /> : null}
              {importing === "page" ? "Importing…" : "Choose file"}
            </Button>
          </SettingRow>
        </SettingsCard>
      </SettingsSection>

      <SettingsSection
        title="History"
        description="Conversations stored on this machine."
      >
        <SettingsCard>
          <SettingRow
            title="Delete chat history"
            description="Permanently delete all conversations."
          >
            <ConfirmDialog
              trigger={
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-8 text-xs text-destructive shadow-none hover:bg-destructive/10 hover:text-destructive"
                >
                  Delete all
                </Button>
              }
              title="Delete all chat history?"
              description="Every session will be permanently deleted. This can't be undone."
              confirmLabel="Delete all"
              onConfirm={handleClearHistory}
            />
          </SettingRow>
        </SettingsCard>
      </SettingsSection>
    </SettingsPage>
  );
};

import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { useBackupExport } from "@/hooks/use-backup-export";
import { purgeSessions } from "@/lib/store/session/commands";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import { useAppearanceStore } from "@/lib/store/use-appearance-store";
import { useThemeStore } from "@/lib/store/use-theme-store";
import { flushPersistedWrites } from "@/lib/store/persisted-storage";
import { pickJsonFile } from "@/lib/transfer/file";
import { importPageFile } from "@/lib/transfer/page";
import { importSessionFile } from "@/lib/transfer/session";
import { importMemoryFile } from "@/lib/transfer/memory";
import { getVersion } from "@tauri-apps/api/app";
import {
  SettingRow,
  SettingsCard,
  SettingsPage,
  SettingsSection,
} from "./settings-layout";

export const SystemSettingsTab = () => {
  const [includeKeys, setIncludeKeys] = useState(false);
  const { exporting, backup } = useBackupExport();
  const [importing, setImporting] = useState<
    "session" | "page" | "memory" | null
  >(null);
  const setSettingsOpen = useUIStateStore(
    (state) => state.setSettingsDialogOpen,
  );
  const setUpdateDialogOpen = useUIStateStore(
    (state) => state.setUpdateDialogOpen,
  );
  const navigate = useNavigate();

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

  const resetSettings = useSettingsStore((state) => state.resetSettings);

  const handleClearHistory = async () => {
    await purgeSessions();
    toast.success("Chat history cleared");
  };

  const handleReset = async () => {
    resetSettings();
    useAppearanceStore.getState().reset();
    useThemeStore.getState().resetThemes();
    toast.success("Settings reset to defaults");
    // The defaults must reach disk before the reload re-reads them.
    await flushPersistedWrites();
    window.location.reload();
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

  const handleImportMemory = async () => {
    setImporting("memory");
    try {
      const picked = await pickJsonFile();
      if (!picked) return;

      const { count } = await importMemoryFile(picked.text);
      toast.success("Memory imported", {
        description:
          count === 1 ? "1 shard restored." : `${count} shards restored.`,
      });
    } catch (error) {
      importFailed(error);
    } finally {
      setImporting(null);
    }
  };

  const handleExport = async () => {
    await backup(includeKeys);
  };

  return (
    <SettingsPage
      title="Backup &amp; import"
      description="Back up, import or clear what Art stores on this machine."
    >
      <SettingsSection
        title="Backup"
        description="One zip with your sessions, journal, tasks, prompts, memory and settings. Caches, cookies, logs and attachment files are left out."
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

          <SettingRow
            title="Import memory"
            description="Restores a memory file. Replaces the memory on this machine."
          >
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={importing !== null}
              onClick={() => void handleImportMemory()}
            >
              {importing === "memory" ? <Spinner /> : null}
              {importing === "memory" ? "Importing…" : "Choose file"}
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

      <SettingsSection
        title="Factory reset"
        description="Erase all settings and restore defaults."
      >
        <SettingsCard>
          <SettingRow
            title="Reset to factory settings"
            description="This will permanently erase all your settings and restore defaults. This action cannot be undone."
          >
            <ConfirmDialog
              trigger={
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-8 text-xs text-destructive shadow-none hover:bg-destructive/10 hover:text-destructive"
                >
                  Reset
                </Button>
              }
              title="Reset to Factory?"
              description="This will permanently erase all your settings and restore defaults. This action cannot be undone."
              confirmLabel="Reset"
              onConfirm={handleReset}
            />
          </SettingRow>
        </SettingsCard>
      </SettingsSection>

      <SettingsSection title="About" description="App information.">
        <SettingsCard>
          <div className="flex items-center justify-between gap-6 px-4 py-3.5">
            <div className="flex min-w-0 flex-col gap-0.5">
              <p className="flex items-baseline gap-3 text-sm font-medium text-foreground">
                Version
                <span className="font-mono text-xs text-muted-foreground">
                  {version ?? "…"}
                </span>
              </p>
              <p className="text-xs text-muted-foreground">Art for desktop.</p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!version}
              onClick={() => {
                setSettingsOpen(false);
                setUpdateDialogOpen(true);
              }}
            >
              Check for updates
            </Button>
          </div>
        </SettingsCard>
      </SettingsSection>
    </SettingsPage>
  );
};

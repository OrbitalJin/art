import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import type { MemoryMode } from "@/lib/memory/types";
import { useMemoryStore } from "@/lib/memory/store";
import { pickJsonFile } from "@/lib/transfer/file";
import { exportMemoryFile, importMemoryFile } from "@/lib/transfer/memory";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";
import {
  CARD_CLASSES,
  SettingRow,
  SettingsCard,
  SettingsPage,
  SettingsSection,
} from "./settings-layout";
import { RadioOption } from "./chat-radio";

const MODES: { mode: MemoryMode; label: string; description: string }[] = [
  {
    mode: "auto",
    label: "Auto-save",
    description:
      "Art saves durable facts you state. Sensitive topics still wait for review.",
  },
  {
    mode: "ask",
    label: "Ask first",
    description:
      "Every new memory waits in review before Art can use it.",
  },
  {
    mode: "off",
    label: "Off",
    description:
      "Art reads and writes no memory. Existing memories stay until you clear them.",
  },
];

export const MemorySettingsTab = () => {
  const setSettingsOpen = useUIStateStore(
    (state) => state.setSettingsDialogOpen,
  );
  const openMemoryDialog = useUIStateStore((state) => state.openMemoryDialog);
  const memoryMode = useSettingsStore((state) => state.memoryMode);
  const setMemoryMode = useSettingsStore((state) => state.setMemoryMode);
  const memorySensitive = useSettingsStore((state) => state.memorySensitive);
  const setMemorySensitive = useSettingsStore(
    (state) => state.setMemorySensitive,
  );
  const memoryNewSessions = useSettingsStore(
    (state) => state.memoryNewSessions,
  );
  const setMemoryNewSessions = useSettingsStore(
    (state) => state.setMemoryNewSessions,
  );
  const resetMemoryDefaults = useSettingsStore(
    (state) => state.resetMemoryDefaults,
  );

  const resetMemory = () => {
    resetMemoryDefaults();
    toast.success("Memory defaults restored");
  };

  const count = useMemoryStore((state) => state.items.length);
  const pending = useMemoryStore(
    (state) => state.items.filter((entry) => entry.status === "pending").length,
  );
  const [importing, setImporting] = useState(false);

  const importFailed = (error: unknown) => {
    toast.error("Import failed", {
      description:
        error instanceof Error ? error.message : "Could not read that file.",
    });
  };

  const handleExport = async () => {
    try {
      await exportMemoryFile();
    } catch (error) {
      toast.error("Export failed", {
        description:
          error instanceof Error ? error.message : "Could not write the file.",
      });
    }
  };

  const handleImport = async () => {
    setImporting(true);
    try {
      const picked = await pickJsonFile();
      if (!picked) return;

      const { count: restored } = await importMemoryFile(picked.text);
      toast.success("Memory imported", {
        description:
          restored === 1 ? "1 shard restored." : `${restored} shards restored.`,
      });
    } catch (error) {
      importFailed(error);
    } finally {
      setImporting(false);
    }
  };

  const handleClear = () => {
    useMemoryStore.getState().clear();
    toast.success("Memory cleared");
  };

  const summary =
    pending > 0
      ? `${count} saved · ${pending} pending review`
      : count === 1
        ? "1 shard saved"
        : `${count} shards saved`;

  return (
    <SettingsPage
      title="Memory"
      description="What Art remembers about you, kept on this machine."
      restore={{
        label: "Restore Memory defaults",
        title: "Restore Memory defaults?",
        description:
          "Resets memory mode, sensitive-topic handling and the new-session default. Saved memory stays untouched.",
        onConfirm: resetMemory,
      }}
      action={
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            setSettingsOpen(false);
            openMemoryDialog();
          }}
        >
          Open memory
        </Button>
      }
    >
      <SettingsSection
        title="Mode"
        description="Memory has its own switch, separate from task approval."
      >
        <div className={CARD_CLASSES}>
          <div
            role="radiogroup"
            aria-label="Memory mode"
            className="divide-y divide-border/50"
          >
            {MODES.map((entry) => (
              <RadioOption
                key={entry.mode}
                label={entry.label}
                description={entry.description}
                selected={memoryMode === entry.mode}
                onSelect={() => setMemoryMode(entry.mode)}
              />
            ))}
          </div>
        </div>
      </SettingsSection>

      <SettingsSection
        title="Sensitive topics"
        description="Health, money, relationships, religion, politics and identity."
      >
        <div className={CARD_CLASSES}>
          <div
            role="radiogroup"
            aria-label="Sensitive topics"
            className="divide-y divide-border/50"
          >
            <RadioOption
              label="Ask first"
              description="Hold these captures for review, even when auto-save is on."
              selected={memorySensitive === "ask"}
              onSelect={() => setMemorySensitive("ask")}
            />
            <div
              aria-disabled
              className="flex w-full items-start gap-3 px-4 py-3.5 opacity-50"
            >
              <span className="mt-0.5 flex size-3.5 shrink-0 items-center justify-center rounded-full border border-border" />
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-sm font-medium text-foreground">
                  Never save
                </span>
                <span className="text-xs text-content-secondary">
                  Never capture sensitive topics. Coming later.
                </span>
              </span>
            </div>
          </div>
        </div>
      </SettingsSection>

      <SettingsSection
        title="Sessions"
        description="New chats follow this default. You can change it per session."
      >
        <SettingsCard>
          <SettingRow
            title="Memory in new sessions"
            description="New sessions start with memory on. Turn it off any time from the rail."
          >
            <Switch
              checked={memoryNewSessions}
              onCheckedChange={setMemoryNewSessions}
              aria-label="Memory in new sessions"
            />
          </SettingRow>
        </SettingsCard>
      </SettingsSection>

      <SettingsSection title="Your memory" description={summary}>
        <SettingsCard>
          <SettingRow
            title="Export memory"
            description="Save a JSON file of every shard, with ids intact."
          >
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void handleExport()}
            >
              Export
            </Button>
          </SettingRow>

          <SettingRow
            title="Import memory"
            description="Restore a memory file. Replaces the memory on this machine."
          >
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={importing}
              onClick={() => void handleImport()}
            >
              {importing ? <Spinner /> : null}
              {importing ? "Importing…" : "Choose file"}
            </Button>
          </SettingRow>

          <SettingRow
            title="Clear all memory"
            description="Forget everything Art knows about you. This can't be undone."
          >
            <ConfirmDialog
              trigger={
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-8 text-xs text-destructive shadow-none hover:bg-destructive/10 hover:text-destructive"
                >
                  Clear all
                </Button>
              }
              title="Clear all memory?"
              description="Every shard will be permanently deleted. This can't be undone."
              confirmLabel="Clear all"
              onConfirm={handleClear}
            />
          </SettingRow>
        </SettingsCard>
      </SettingsSection>

      <SettingsSection
        title="Privacy"
        description="Where memory lives and when it leaves."
      >
        <SettingsCard>
          <div className="flex flex-col gap-2 px-4 py-3.5 text-xs leading-relaxed text-content-secondary">
            <p>
              Memory is stored in a local file on this machine. It is never sent
              to a memory service, never included in the system prompt, and
              never attached to messages automatically.
            </p>
            <p>
              Shard content is sent to the gateway only when the model calls a
              recall tool and the tool returns shards. Private sessions and
              sessions with memory off send no memory content and expose no
              memory tools.
            </p>
            <p>
              Secret-like input is rejected. Sensitive topics wait for your
              review instead of saving automatically.
            </p>
          </div>
        </SettingsCard>
      </SettingsSection>
    </SettingsPage>
  );
};

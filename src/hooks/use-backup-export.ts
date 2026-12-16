import { useState } from "react";
import { revealItemInDir } from "@tauri-apps/plugin-opener";
import { toast } from "sonner";
import { exportBackup } from "@/lib/backup/export";

const formatBytes = (bytes: number): string => {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

/** Run a backup zip and report it. Returns whether a file was written. */
export const useBackupExport = () => {
  const [exporting, setExporting] = useState(false);

  const backup = async (includeKeys = false): Promise<boolean> => {
    setExporting(true);
    try {
      const result = await exportBackup({ includeKeys });
      if (!result) return false;

      toast.success("Backup saved", {
        description: `${result.files} files, ${formatBytes(result.bytes)}`,
        action: {
          label: "Show in folder",
          onClick: () => void revealItemInDir(result.path),
        },
      });
      return true;
    } catch (error) {
      toast.error("Backup failed", {
        description:
          error instanceof Error
            ? error.message
            : "Could not write the backup file.",
      });
      return false;
    } finally {
      setExporting(false);
    }
  };

  return { exporting, backup };
};

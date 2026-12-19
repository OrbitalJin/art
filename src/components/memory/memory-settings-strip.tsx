import { Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { MemoryMode } from "@/lib/memory/types";
import { MODE_LABELS } from "./labels";

interface MemorySettingsStripProps {
  mode: MemoryMode;
  sensitive: "ask" | "never";
  newSessions: boolean;
  onOpenSettings: () => void;
}

const Cell = ({ label, value }: { label: string; value: string }) => (
  <div className="flex min-w-0 flex-col gap-0.5">
    <span className="text-xs text-muted-foreground">{label}</span>
    <span className="truncate text-xs font-medium">{value}</span>
  </div>
);

/** The page's quiet reminder of the posture memory is in, with a way to change it. */
export const MemorySettingsStrip = ({
  mode,
  sensitive,
  newSessions,
  onOpenSettings,
}: MemorySettingsStripProps) => (
  <section
    aria-label="Memory settings summary"
    className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-border/50 bg-card px-3 py-2"
  >
    <Cell label="Capture" value={MODE_LABELS[mode]} />
    <Cell
      label="Sensitive topics"
      value={sensitive === "never" ? "Never stored" : "Ask first"}
    />
    <Cell label="New sessions" value={newSessions ? "Memory on" : "Memory off"} />
    <Cell label="Private chats" value="No reads or writes" />
    <Button
      type="button"
      size="xs"
      variant="ghost"
      className="ml-auto text-muted-foreground"
      onClick={onOpenSettings}
    >
      <Settings2 />
      Settings
    </Button>
  </section>
);

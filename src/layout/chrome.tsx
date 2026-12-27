import { SettingsDialog } from "@/components/settings/settings-dialog";
import { MemoryBrowserDialog } from "@/components/memory/memory-browser-dialog";
import { useNavigation } from "@/components/layout/navigation";
import { Command } from "@/components/command";

/**
 * Frame-level overlays. The old floating chrome pill is gone; the top bar and
 * sidebars are structural children of each page frame.
 */
export const Chrome = () => {
  const { items } = useNavigation();

  return (
    <>
      <SettingsDialog />
      <MemoryBrowserDialog />
      <Command items={items} />
    </>
  );
};

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ModelPickerDialog } from "@/components/models/model-picker-dialog";
import { getVersion } from "@tauri-apps/api/app";
import { useMemoryStore } from "@/lib/memory/store";
import { useAppearanceStore } from "@/lib/store/use-appearance-store";
import { useSettingsStore } from "@/lib/store/use-settings-store";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";
import { cn } from "@/lib/utils";
import {
  Brain,
  CloudDownload,
  DatabaseBackup,
  Globe,
  RotateCcw,
  Palette,
  Search,
  Shield,
  SlidersHorizontal,
  UserCircle,
  X,
  type LucideIcon,
} from "lucide-react";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { useAppUpdater } from "@/hooks/use-app-updater";
import { AccessSettingsTab } from "./tabs/access";
import { AppearanceSettingTab } from "./tabs/appearance";
import { IdentitiesSettingsTab } from "./tabs/identities";
import { KeysSettingsTab } from "./tabs/keys";
import { MemorySettingsTab } from "./tabs/memory";
import { SystemSettingsTab } from "./tabs/system";
import { UpdatesSettingsTab } from "./tabs/updates";
import {
  SettingsChromeContext,
  type SettingsSectionId,
} from "./settings-context";

interface SettingsSectionDef {
  id: SettingsSectionId;
  label: string;
  group: "Assistant" | "Experience" | "Data";
  icon: LucideIcon;
  keywords: string;
  component: React.FC;
}

const SECTIONS: SettingsSectionDef[] = [
  {
    id: "keys",
    label: "Models & keys",
    group: "Assistant",
    icon: SlidersHorizontal,
    keywords: "general defaults model persona enter send access art key gateway search nutrition upload secret",
    component: KeysSettingsTab,
  },
  {
    id: "memory",
    label: "Memory",
    group: "Assistant",
    icon: Brain,
    keywords: "shards remember auto-save review sensitive sessions",
    component: MemorySettingsTab,
  },
  {
    id: "access",
    label: "Access & tools",
    group: "Assistant",
    icon: Shield,
    keywords: "read only ask write autonomous approval tools",
    component: AccessSettingsTab,
  },
  {
    id: "identities",
    label: "Identities",
    group: "Experience",
    icon: UserCircle,
    keywords: "profile name user agent personality",
    component: IdentitiesSettingsTab,
  },
  {
    id: "appearance",
    label: "Appearance",
    group: "Experience",
    icon: Palette,
    keywords: "theme color scheme light dark display font radius motion",
    component: AppearanceSettingTab,
  },
  {
    id: "data",
    label: "Backup & import",
    group: "Data",
    icon: DatabaseBackup,
    keywords: "backup export import session page history reset about",
    component: SystemSettingsTab,
  },
  {
    id: "updates",
    label: "Updates",
    group: "Data",
    icon: CloudDownload,
    keywords: "update version changelog release download install restart",
    component: UpdatesSettingsTab,
  },
];

const GROUPS = ["Assistant", "Experience", "Data"] as const;

const itemClasses = (active: boolean) =>
  cn(
    "flex h-8 w-full items-center gap-2.5 rounded-md px-2.5 text-left text-[13px] outline-none",
    "transition-colors duration-100 focus-visible:ring-2 focus-visible:ring-ring/50",
    active
      ? "bg-muted font-medium text-foreground"
      : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
  );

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
  const resetSettings = useSettingsStore((state) => state.resetSettings);
  const activeId = useUIStateStore((state) => state.settingsSection);
  const setActiveId = useUIStateStore((state) => state.setSettingsSection);
  const setUpdateAvailable = useUIStateStore(
    (state) => state.setUpdateAvailable,
  );
  const memoryPending = useMemoryStore(
    (state) => state.items.filter((entry) => entry.status === "pending").length,
  );

  const [trail, setTrail] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [version, setVersion] = useState<string | null>(null);

  const active = SECTIONS.find((entry) => entry.id === activeId) ?? SECTIONS[0];

  const openSection = useCallback(
    (id: SettingsSectionId) => {
      setActiveId(id);
      setTrail([]);
    },
    [setActiveId],
  );

  // Check at launch even while Settings is closed; when an update turns up,
  // flag it for the menu badge and open Settings on Updates.
  const onUpdateAvailable = useCallback(() => {
    setUpdateAvailable(true);
    setActiveId("updates");
    setSettingsOpen(true);
  }, [setActiveId, setSettingsOpen, setUpdateAvailable]);

  useAppUpdater(true, onUpdateAvailable);

  const chrome = useMemo(
    () => ({ openSection, setTrail }),
    [openSection],
  );

  const normalizedQuery = query.trim().toLowerCase();
  const filteredSections = normalizedQuery
    ? SECTIONS.filter((entry) =>
        `${entry.label} ${entry.keywords}`
          .toLowerCase()
          .includes(normalizedQuery),
      )
    : SECTIONS;

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [activeId]);

  useEffect(() => {
    if (!settingsOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }

      const target = event.target as HTMLElement | null;
      const typing =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT" ||
        target?.isContentEditable;

      if (typing) return;

      event.preventDefault();
      searchRef.current?.focus();
      searchRef.current?.select();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [settingsOpen]);

  useEffect(() => {
    let mounted = true;

    void getVersion()
      .then((value) => {
        if (mounted) setVersion(value);
      })
      .catch(() => {
        if (mounted) setVersion(null);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const handleRestore = () => {
    resetSettings();
    useAppearanceStore.getState().reset();
    toast.success("Settings restored to defaults");
  };

  const ActiveSection = active.component;
  const crumbs = ["Settings", active.label, ...trail];

  return (
    <>
      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogContent
          showCloseButton={false}
          className={cn(
            "flex h-[min(720px,calc(100vh-4rem))] w-[calc(100vw-4rem)] max-w-[1060px] flex-col gap-0",
            "overflow-hidden rounded-2xl bg-background p-0 ring-1 ring-foreground/10 sm:max-w-[1060px]",
            "md:flex-row",
          )}
        >
          <DialogTitle className="sr-only">Settings</DialogTitle>
          <DialogDescription className="sr-only">
            Manage your preferences.
          </DialogDescription>

          <aside className="hidden w-[252px] shrink-0 flex-col border-r bg-muted/20 md:flex">
            <div className="px-4 pt-5 pb-3">
              <span className="text-[15px] font-semibold tracking-tight">
                Settings
              </span>
            </div>

            <div className="px-3 pb-2">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground/70" />
                <Input
                  ref={searchRef}
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search settings"
                  aria-label="Search settings"
                  className="h-8 pr-8 pl-8 text-xs shadow-none"
                />
                <kbd className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 rounded border border-border/70 px-1 font-mono text-[10px] leading-4 text-muted-foreground/70">
                  /
                </kbd>
              </div>
            </div>

            <nav
              aria-label="Settings sections"
              className="min-h-0 flex-1 overflow-y-auto px-2 pb-3"
            >
              {GROUPS.map((group) => {
                const items = filteredSections.filter(
                  (entry) => entry.group === group,
                );
                if (items.length === 0) return null;

                return (
                  <div key={group} className="pt-2 first:pt-1">
                    <div className="px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground/80">
                      {group}
                    </div>
                    <div className="flex flex-col gap-0.5">
                      {items.map((entry) => {
                        const Icon = entry.icon;
                        const selected = entry.id === activeId;

                        return (
                          <button
                            key={entry.id}
                            type="button"
                            aria-current={selected ? "page" : undefined}
                            className={itemClasses(selected)}
                            onClick={() => openSection(entry.id)}
                          >
                            <Icon
                              className={cn(
                                "size-4 shrink-0",
                                selected
                                  ? "opacity-100"
                                  : "opacity-70",
                              )}
                            />
                            <span className="min-w-0 flex-1 truncate">
                              {entry.label}
                            </span>
                            {entry.id === "memory" && memoryPending > 0 ? (
                              <span className="rounded-full border border-amber-500/25 bg-amber-500/10 px-1.5 font-mono text-[10px] leading-4 tabular-nums text-amber-600 dark:text-amber-400">
                                {memoryPending}
                              </span>
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              {filteredSections.length === 0 ? (
                <p className="px-2.5 py-6 text-xs text-muted-foreground">
                  No settings match “{query.trim()}”.
                </p>
              ) : null}
            </nav>

            <div className="flex items-center justify-between border-t px-4 py-2.5 text-[11px] text-muted-foreground">
              <span>Art</span>
              <span className="font-mono tabular-nums">
                {version ? `v${version}` : ""}
              </span>
            </div>
          </aside>

          <div className="flex min-w-0 flex-1 flex-col">
            <header className="flex h-[52px] shrink-0 items-center gap-2 border-b px-4 text-[12.5px] text-muted-foreground md:px-6">
              <Globe className="size-3.5 md:hidden" />
              {crumbs.map((crumb, index) => {
                const last = index === crumbs.length - 1;

                return (
                  <React.Fragment key={`${crumb}-${index}`}>
                    {index > 0 ? (
                      <span
                        aria-hidden
                        className="text-muted-foreground/40"
                      >
                        /
                      </span>
                    ) : null}
                    <span
                      className={cn(
                        "truncate",
                        last && "font-medium text-foreground",
                        index === 0 && "hidden sm:inline",
                      )}
                    >
                      {crumb}
                    </span>
                  </React.Fragment>
                );
              })}

              <div className="ml-auto flex shrink-0 items-center gap-1">
                <ConfirmDialog
                  trigger={
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 gap-1.5 px-2 text-xs font-normal text-muted-foreground hover:text-foreground"
                    >
                      <RotateCcw className="size-3.5" />
                      <span className="hidden lg:inline">Restore defaults</span>
                    </Button>
                  }
                  title="Restore defaults?"
                  description="This resets preferences, appearance and access on this device. Your themes and saved data stay."
                  confirmLabel="Restore defaults"
                  onConfirm={handleRestore}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Close settings"
                  className="size-7 text-muted-foreground hover:text-foreground"
                  onClick={() => setSettingsOpen(false)}
                >
                  <X className="size-3.5" />
                </Button>
              </div>
            </header>

            <div className="flex shrink-0 gap-1 overflow-x-auto border-b p-2 md:hidden">
              {SECTIONS.map((entry) => {
                const Icon = entry.icon;
                const selected = entry.id === activeId;

                return (
                  <button
                    key={entry.id}
                    type="button"
                    aria-current={selected ? "page" : undefined}
                    onClick={() => openSection(entry.id)}
                    className={cn(
                      "flex h-7 shrink-0 items-center gap-1.5 rounded-md px-2 text-xs",
                      selected
                        ? "bg-muted font-medium text-foreground"
                        : "text-muted-foreground",
                    )}
                  >
                    <Icon className="size-3.5" />
                    {entry.label}
                  </button>
                );
              })}
            </div>

            <div
              ref={scrollRef}
              className="scroll-fade-y min-h-0 flex-1 overflow-y-auto"
            >
              <div className="p-6">
                <SettingsChromeContext.Provider value={chrome}>
                  <ActiveSection />
                </SettingsChromeContext.Provider>
              </div>
            </div>
          </div>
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

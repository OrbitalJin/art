import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useHotkey } from "@tanstack/react-hotkeys";
import {
  ArrowLeft,
  BookPlus,
  Brain,
  CheckSquare,
  Keyboard,
  MessageCirclePlus,
  NotebookPen,
  Search,
  Settings2,
} from "lucide-react";
import {
  Command as CommandRoot,
  CommandDialog,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import { createSession } from "@/lib/store/session/commands";
import type { NavigationItem } from "@/components/layout/navigation";
import { createPage } from "@/lib/store/journal/commands";
import { useJournalIndex } from "@/lib/store/journal/index-store";
import { ShortcutHint } from "./ui/kbd";
import { useUIStateStore } from "@/lib/store/use-ui-state-store";
import {
  SHORTCUT_LIST,
  sectionShortcut,
  shortcutKeys,
  shortcutTokens,
} from "@/lib/shortcuts";

const SHORTCUT_GROUPS = ["Global", "Chat", "Journal", "Tasks"] as const;

interface Props {
  items: NavigationItem[];
}

export const Command: React.FC<Props> = ({ items }) => {
  const setSettingsDialogOpen = useUIStateStore(
    (state) => state.setSettingsDialogOpen,
  );
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<"commands" | "keybinds">("commands");
  const navigate = useNavigate();
  const location = useLocation();

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) setView("commands");
  };

  const handleQuickSession = () => {
    const id = createSession("Quick Session");
    handleNavigate(`/session/${id}`);
  };

  const handleQuickThought = () => {
    const id = createPage(
      useJournalIndex.getState().currentWorkspace,
      "Quick Thought",
    );
    handleNavigate(`/journal/${id}`);
  };

  const handleQuickTask = () => {
    // Already on the tasks page, the page's own binding opens the dialog.
    // Navigate with `create` merged in so `?view=` survives either way.
    if (location.pathname.startsWith("/tasks")) {
      const params = new URLSearchParams(location.search);
      params.set("create", "true");
      setOpen(false);
      navigate({ pathname: "/tasks", search: params.toString() });
      return;
    }
    handleNavigate("/tasks?create=true");
  };

  const handleOpenSettings = () => {
    setSettingsDialogOpen(true);
    setOpen(false);
  };

  // Remember this: carry any selected text in as the statement. The Memory
  // page opens the add dialog from the query string, so a palette action can
  // hand off without a cross-page store.
  const handleRememberThis = () => {
    const selection = window.getSelection()?.toString().trim().slice(0, 500) ?? "";
    const params = new URLSearchParams({ compose: "remember" });
    if (selection) params.set("prefill", selection);
    handleNavigate(`/memory?${params.toString()}`);
  };

  const handleOpenMemorySearch = () => {
    handleNavigate("/memory?search=focus");
  };

  const handleNavigate = (path: string) => {
    navigate(path);
    setOpen(false);
  };

  useHotkey(shortcutKeys("commandPalette"), () => handleOpenChange(!open));

  useHotkey(
    sectionShortcut(1).keys,
    () => {
      const item = items[0];
      if (item) handleNavigate(item.href);
    },
    { ignoreInputs: false },
  );

  useHotkey(
    sectionShortcut(2).keys,
    () => {
      const item = items[1];
      if (item) handleNavigate(item.href);
    },
    { ignoreInputs: false },
  );

  useHotkey(
    sectionShortcut(3).keys,
    () => {
      const item = items[2];
      if (item) handleNavigate(item.href);
    },
    { ignoreInputs: false },
  );

  useHotkey(
    sectionShortcut(4).keys,
    () => {
      const item = items[3];
      if (item) handleNavigate(item.href);
    },
    { ignoreInputs: false },
  );

  useHotkey(
    sectionShortcut(5).keys,
    () => {
      const item = items[4];
      if (item) handleNavigate(item.href);
    },
    { ignoreInputs: false },
  );

  useHotkey(shortcutKeys("settings"), handleOpenSettings);

  // The new-item key belongs to the mounted page, so the palette only shows it
  // on the action that page would run.
  const newItemAction = location.pathname.startsWith("/tasks")
    ? "task"
    : location.pathname.startsWith("/journal")
      ? "thought"
      : location.pathname.startsWith("/session")
        ? "session"
        : null;

  return (
    <CommandDialog
      open={open}
      onOpenChange={handleOpenChange}
      title={view === "keybinds" ? "Keybinds" : "Command Palette"}
    >
      {view === "commands" ? (
        <CommandRoot>
          <CommandInput placeholder="Search..." />
          <CommandList>
            <CommandEmpty>No results found.</CommandEmpty>

            <CommandGroup heading="Navigate">
              {items.map((item: NavigationItem, index: number) => {
                const Icon = item.activeIcon;
                return (
                  <CommandItem
                    key={item.href}
                    value={item.label}
                    onSelect={() => handleNavigate(item.href)}
                  >
                    <Icon className="mr-2 h-4 w-4" />
                    {item.label}

                    <CommandShortcut>
                      <ShortcutHint
                        tokens={sectionShortcut(index + 1).tokens}
                        className="scale-80"
                      />
                    </CommandShortcut>
                  </CommandItem>
                );
              })}

              <CommandItem value="settings" onSelect={handleOpenSettings}>
                <Settings2 className="mr-2 h-4 w-4" />
                Settings
                <CommandShortcut>
                  <ShortcutHint
                    tokens={shortcutTokens("settings")}
                    className="scale-80"
                  />
                </CommandShortcut>
              </CommandItem>
            </CommandGroup>

            <CommandSeparator />

            <CommandGroup heading="Memory">
              <CommandItem value="open memory" onSelect={() => handleNavigate("/memory")}>
                <Brain className="mr-2 h-4 w-4" />
                Open memory
                <CommandShortcut>
                  <ShortcutHint
                    tokens={sectionShortcut(5).tokens}
                    className="scale-80"
                  />
                </CommandShortcut>
              </CommandItem>

              <CommandItem
                value="remember this add memory new memory"
                onSelect={handleRememberThis}
              >
                <NotebookPen className="mr-2 h-4 w-4" />
                Remember this
              </CommandItem>

              <CommandItem
                value="forget memory search find memory"
                onSelect={handleOpenMemorySearch}
              >
                <Search className="mr-2 h-4 w-4" />
                Forget a memory
              </CommandItem>
            </CommandGroup>

            <CommandSeparator />

            <CommandGroup heading="Help">
              <CommandItem
                value="keybinds keyboard shortcuts keys"
                onSelect={() => setView("keybinds")}
              >
                <Keyboard className="mr-2 h-4 w-4" />
                Keybinds
              </CommandItem>
            </CommandGroup>

            <CommandSeparator />

            <CommandGroup heading="Quick Actions">
              <CommandItem value="quick session" onSelect={handleQuickSession}>
                <MessageCirclePlus className="mr-2 h-4 w-4" />
                New Session
                <CommandShortcut>
                  {newItemAction === "session" ? (
                    <ShortcutHint
                      tokens={shortcutTokens("newItem")}
                      className="scale-80"
                    />
                  ) : null}
                </CommandShortcut>
              </CommandItem>

              <CommandItem value="quick thought" onSelect={handleQuickThought}>
                <BookPlus className="mr-2 h-4 w-4" />
                Quick Thought
                <CommandShortcut>
                  {newItemAction === "thought" ? (
                    <ShortcutHint
                      tokens={shortcutTokens("newItem")}
                      className="scale-80"
                    />
                  ) : null}
                </CommandShortcut>
              </CommandItem>

              <CommandItem value="quick task" onSelect={handleQuickTask}>
                <CheckSquare className="mr-2 h-3 w-3" />
                New Task
                <CommandShortcut>
                  {newItemAction === "task" ? (
                    <ShortcutHint
                      tokens={shortcutTokens("newItem")}
                      className="scale-80"
                    />
                  ) : null}
                </CommandShortcut>
              </CommandItem>
            </CommandGroup>
          </CommandList>
        </CommandRoot>
      ) : (
        <CommandRoot key="keybinds">
          <div className="flex items-center gap-2 px-3 pt-2.5 text-xs">
            <button
              type="button"
              onClick={() => setView("commands")}
              className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" />
              Back
            </button>
            <span className="ml-auto font-medium text-muted-foreground/70">
              Keybinds
            </span>
          </div>

          <CommandInput placeholder="Search keybinds..." />
          <CommandList>
            <CommandEmpty>No keybinds found.</CommandEmpty>

            <CommandGroup heading="Navigate">
              {items.map((item: NavigationItem, index: number) => {
                const Icon = item.activeIcon;
                return (
                  <CommandItem
                    key={item.href}
                    value={`go to ${item.label} ${item.href}`}
                    onSelect={() => setOpen(false)}
                  >
                    <Icon className="mr-2 h-4 w-4" />
                    Go to {item.label}
                    <CommandShortcut>
                      <ShortcutHint
                        tokens={sectionShortcut(index + 1).tokens}
                        className="scale-80"
                      />
                    </CommandShortcut>
                  </CommandItem>
                );
              })}
            </CommandGroup>

            {SHORTCUT_GROUPS.map((group) => (
              <CommandGroup key={group} heading={group}>
                {SHORTCUT_LIST.filter((shortcut) => shortcut.group === group).map(
                  (shortcut) => (
                    <CommandItem
                      key={shortcut.id}
                      value={`${shortcut.label} ${shortcut.id} ${shortcut.group} ${shortcut.tokens.join(" ")}`}
                      onSelect={() => setOpen(false)}
                    >
                      <Keyboard className="mr-2 h-4 w-4" />
                      {shortcut.label}
                      <CommandShortcut>
                        <ShortcutHint
                          tokens={shortcut.tokens}
                          className="scale-80"
                        />
                      </CommandShortcut>
                    </CommandItem>
                  ),
                )}
              </CommandGroup>
            ))}
          </CommandList>
        </CommandRoot>
      )}
    </CommandDialog>
  );
};

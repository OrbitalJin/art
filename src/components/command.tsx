import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useHotkey } from "@tanstack/react-hotkeys";
import {
  BookPlus,
  CheckSquare,
  MessageCirclePlus,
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
  sectionShortcut,
  shortcutKeys,
  shortcutTokens,
} from "@/lib/shortcuts";
interface Props {
  items: NavigationItem[];
}

export const Command: React.FC<Props> = ({ items }) => {
  const setSettingsDialogOpen = useUIStateStore(
    (state) => state.setSettingsDialogOpen,
  );
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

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

  const handleNavigate = (path: string) => {
    navigate(path);
    setOpen(false);
  };

  useHotkey(shortcutKeys("commandPalette"), () => setOpen((open) => !open));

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
    <CommandDialog open={open} onOpenChange={setOpen} title="Command Palette">
      <CommandRoot>
      <CommandInput placeholder="Search..." />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>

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

        <CommandSeparator />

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
              <ShortcutHint tokens={shortcutTokens("settings")} className="scale-80" />
            </CommandShortcut>
          </CommandItem>
        </CommandGroup>
      </CommandList>
      </CommandRoot>
    </CommandDialog>
  );
};

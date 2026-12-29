import { describe, expect, test } from "bun:test";
import {
  defaultChatState,
  defaultJournalState,
  defaultTasksState,
  migratePersistedUIState,
  normalizePersistedUIState,
} from "./ui-state";

describe("persisted UI state migration", () => {
  test("v1 splits old inspector state from the new floating rails", () => {
    const migrated = migratePersistedUIState(
      {
        chatState: {
          sidebarOpen: false,
          railOpen: true,
          railSection: "tools",
          pinnedOpen: false,
          sessionsOpen: false,
          sessionFilter: "pinned",
        },
        journalState: {
          sidebarOpen: false,
          pinnedOpen: false,
          zoomLevel: 140,
          selectedTags: ["research"],
          workspace: "research",
        },
        tasksState: {
          sidebarOpen: false,
          view: "calendar",
          filter: "today",
        },
        intervalState: {
          preset: "wide-memo",
          layouts: {},
          playerOpen: false,
        },
      },
      1,
    );

    expect(migrated.chatState).toMatchObject({
      sidebarOpen: false,
      railOpen: false,
      railPinned: false,
      railSection: null,
      pinnedOpen: false,
      sessionsOpen: false,
      sessionFilter: "pinned",
    });
    expect(migrated.journalState).toMatchObject({
      sidebarOpen: false,
      railOpen: false,
      railPinned: false,
      railSection: null,
      zoomLevel: 140,
      selectedTags: ["research"],
      workspace: "research",
    });
    expect(migrated.tasksState).toMatchObject({
      sidebarOpen: false,
      calendarRailOpen: true,
      view: "calendar",
      filter: "today",
    });
    expect(migrated.intervalState.playerOpen).toBe(false);
    expect(migrated.intervalState.preset).toBe("wide-memo");
  });

  test("v1 carries a closed old rail to the Tasks calendar rail", () => {
    const migrated = migratePersistedUIState(
      {
        chatState: { ...defaultChatState, railOpen: false },
        tasksState: {
          sidebarOpen: defaultTasksState.sidebarOpen,
          view: defaultTasksState.view,
          filter: defaultTasksState.filter,
        },
      },
      1,
    );

    expect(migrated.chatState.railOpen).toBe(false);
    expect(migrated.tasksState.calendarRailOpen).toBe(false);
  });

  test("an explicit older Tasks calendar flag wins over the old shared rail", () => {
    const migrated = migratePersistedUIState(
      {
        chatState: { ...defaultChatState, railOpen: false },
        tasksState: { ...defaultTasksState, calendarRailOpen: true },
      },
      0,
    );

    expect(migrated.tasksState.calendarRailOpen).toBe(true);
  });

  test("normalizing a current shape keeps chat, journal and Tasks rails independent", () => {
    const normalized = normalizePersistedUIState({
      chatState: {
        ...defaultChatState,
        railOpen: true,
        railPinned: true,
        railSection: "sources",
      },
      journalState: {
        ...defaultJournalState,
        railOpen: true,
        railPinned: false,
        railSection: "outline",
      },
      tasksState: { ...defaultTasksState, calendarRailOpen: false },
    });

    expect(normalized.chatState).toMatchObject({
      railOpen: true,
      railPinned: true,
      railSection: "sources",
    });
    expect(normalized.journalState).toMatchObject({
      railOpen: true,
      railPinned: false,
      railSection: "outline",
    });
    expect(normalized.tasksState.calendarRailOpen).toBe(false);
  });

  test("malformed or missing slices fall back to defaults without throwing", () => {
    const normalized = normalizePersistedUIState({
      chatState: {
        railOpen: "yes",
        railSection: 42,
        sessionFilter: "unknown",
      },
      journalState: {
        selectedTags: [1, "ok"],
        workspace: "nowhere",
        zoomLevel: Number.NaN,
      },
      tasksState: { view: "broken", filter: "broken" },
      intervalState: "broken",
    });

    expect(normalized.chatState.railOpen).toBe(defaultChatState.railOpen);
    expect(normalized.chatState.railSection).toBe(defaultChatState.railSection);
    expect(normalized.chatState.sessionFilter).toBe(
      defaultChatState.sessionFilter,
    );
    expect(normalized.journalState.selectedTags).toEqual(["ok"]);
    expect(normalized.journalState.workspace).toBe(
      defaultJournalState.workspace,
    );
    expect(normalized.journalState.zoomLevel).toBe(
      defaultJournalState.zoomLevel,
    );
    expect(normalized.tasksState.view).toBe(defaultTasksState.view);
    expect(normalized.tasksState.filter).toBe(defaultTasksState.filter);
    expect(normalized.intervalState.playerOpen).toBe(true);
  });
});

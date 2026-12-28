import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { JournalSuggestionList } from "./journal/journal-suggestion-list";
import { StashSuggestionList } from "./stash/stash-suggestion-list";
import { SlashCommandList } from "./slash-command-list";
import { SLASH_COMMANDS, filterSlashCommands } from "./slash-commands";

const noop = () => {};

const expectInOrder = (markup: string, texts: string[]) => {
  const positions = texts.map((text) => markup.indexOf(text));
  for (const [index, position] of positions.entries()) {
    expect(position, `missing "${texts[index]}"`).toBeGreaterThanOrEqual(0);
  }
  expect(positions).toEqual([...positions].sort((a, b) => a - b));
};

describe("composer pickers", () => {
  test("journal references group by pinned, then workspace order, without tabs", () => {
    const markup = renderToStaticMarkup(
      <JournalSuggestionList
        items={[
          {
            id: "research",
            label: "Research notes",
            workspace: "research",
            pinned: false,
            lastViewedAt: 0,
            wordCount: 300,
          },
          {
            id: "pinned",
            label: "Pinned notes",
            workspace: "personal",
            pinned: true,
            lastViewedAt: 0,
            wordCount: 0,
          },
          {
            id: "work",
            label: "Work notes",
            workspace: "work",
            pinned: false,
            lastViewedAt: 0,
            wordCount: 1,
          },
          {
            id: "personal",
            label: "Personal notes",
            workspace: "personal",
            pinned: false,
            lastViewedAt: 0,
            wordCount: 300,
          },
        ]}
        command={noop}
      />,
    );

    expect(markup).not.toContain('role="tab"');
    expectInOrder(markup, [
      "Pinned",
      "Pinned notes",
      "Work",
      "Work notes",
      "Personal",
      "Personal notes",
      "Research",
      "Research notes",
    ]);
    expect(markup).toContain("Empty");
    expect(markup).toContain("1 word");
    expect(markup).toContain("300 words");
  });

  test("stash groups templates before snippets and renders the action footer", () => {
    const markup = renderToStaticMarkup(
      <StashSuggestionList
        items={[
          {
            id: "standup",
            label: "Standup update",
            preview: "Yesterday: … Today: … Blockers: …",
            kind: "snippet",
          },
          {
            id: "pr",
            label: "PR review",
            preview: "Review this diff for bugs and missing tests",
            kind: "template",
          },
        ]}
        command={noop}
        onCreate={noop}
        onEdit={noop}
        onDelete={noop}
      />,
    );

    expect(markup).not.toContain("Prompt stash");
    expectInOrder(markup, [
      "Templates",
      "PR review",
      "Snippets",
      "Standup update",
    ]);
    expect(markup).toContain("Review this diff for bugs and missing tests");
    expect(markup).toContain("Insert");
    expect(markup).toContain("New");
    expect(markup).toContain("Edit");
    expect(markup).toContain("Delete");
  });

  test("stash offers New even when there are no saved prompts", () => {
    const markup = renderToStaticMarkup(
      <StashSuggestionList
        items={[]}
        command={noop}
        onCreate={noop}
        onEdit={noop}
        onDelete={noop}
      />,
    );

    expect(markup).toContain("No saved prompts match");
    expect(markup).toContain("New saved prompt");
    expect(markup).not.toContain("Insert");
  });

  test("slash commands group in order and show labels instead of slash ids", () => {
    const markup = renderToStaticMarkup(
      <SlashCommandList items={[...SLASH_COMMANDS]} command={noop} />,
    );

    expectInOrder(markup, [
      "Chat",
      "Side chat",
      "Create",
      "New session",
      "Agent",
      "Model",
      "Session",
      "Branch",
      "App",
      "Settings",
    ]);
    expect(markup).toContain("/btw");
    expect(markup).not.toContain("/new");
    expect(markup).not.toContain("Commands");
  });

  test("side chat command carries its trigger and search keywords", () => {
    expect(SLASH_COMMANDS[0]).toMatchObject({
      id: "btw",
      group: "Chat",
      label: "Side chat",
      description: "Ask aside without derailing this chat",
      trigger: "/btw",
    });

    for (const query of ["side", "aside", "quick", "btw", "/btw"]) {
      expect(filterSlashCommands(query).map((command) => command.id)).toContain(
        "btw",
      );
    }
    expect(filterSlashCommands("btw").map((command) => command.id)).toEqual([
      "btw",
    ]);
    expect(filterSlashCommands("archive").map((command) => command.id)).toEqual([
      "archive",
    ]);
  });

  test("file and rail commands are offered with their descriptions", () => {
    expect(SLASH_COMMANDS.find((command) => command.id === "file")).toMatchObject(
      {
        group: "Create",
        label: "File",
        description: "Attach an image or PDF",
      },
    );
    expect(SLASH_COMMANDS.find((command) => command.id === "rail")).toMatchObject(
      {
        group: "App",
        label: "Rail",
        description: "Show or hide the inspector rail",
      },
    );

    const markup = renderToStaticMarkup(
      <SlashCommandList items={[...SLASH_COMMANDS]} command={noop} />,
    );
    expect(markup).toContain("Attach an image or PDF");
    expect(markup).toContain("Show or hide the inspector rail");
  });

  test("filtered commands only include the surviving groups", () => {
    const items = SLASH_COMMANDS.filter((command) => command.id === "model");
    const markup = renderToStaticMarkup(
      <SlashCommandList items={items} command={noop} />,
    );

    expect(markup).toContain("Agent");
    expect(markup).toContain("Model");
    expect(markup).not.toContain("Create");
    expect(markup).not.toContain("Session");
  });
});

# TODO

Detailed feature tracking for Art.

This file tracks shipped work, in-progress items, and planned improvements.

---

## Chat

### Shipped

- [x] Multi-session support with a dedicated sidebar
- [x] Lazy loading for sessions
- [x] Rename sessions
- [x] Persistence for chat data
- [x] Export/import for sessions
- [x] Store API key in local storage instead of `.env`
- [x] Pinnable sessions with support for multiple pins
- [x] Collapsible sessions tab
- [x] Scroll-to-bottom button
- [x] Improve chat responsiveness
- [x] Expandable prompt box up to 75% of screen size
- [x] Add wrap lines toggle
- [x] Fix markdown rendering
- [x] Toast notifications
- [x] Handle aborted messages and other errors
- [x] Break down chat into message list and layout
- [x] Dedicated `use-chat` context and rename chat context
- [x] Cancel requests with `AbortController`
- [x] Give system prompt more context
- [x] Generate and regenerate chat title
- [x] Fix session switching edge cases, suchs as deleting all sessions
- [x] Fix deleting `activeId` issue
- [x] Add traits to customize model behavior
- [x] Fork session
- [x] Create note from session
- [x] Add modes: chat, research, tutor
- [x] Add archived state
- [x] Search grounding
- [x] Image attachments and paste support
- [x] Model reasoning support
- [x] LaTeX support for chat
- [x] Migrate to a generic AI gateway
- [x] Session token usage
- [x] Concurrent streaming sessions with per-session drafts
- [x] Separate Chat and Agent workspaces with `Ctrl+Tab` switching
- [x] Agent tool calling for journal, tasks, and local files
- [x] Agent tools for tasks: list, read, create, update, delete
- [x] Tool access policy: read-only, confirm, or autonomous
- [x] Destructive-tool approval gating
- [x] Per-session approval and question queues
- [x] Inline tool calls and agent activity bar
- [x] Ask-user tool with clarifying choices
- [x] Per-session folder scoping for local context
- [x] Settle finished sessions without archiving them
- [x] PDF support (read from connected folders and attach in chat)
- [x] Attachments uploaded to PocketBase
- [x] Exa web, news, and page fetch tools
- [x] YouTube transcripts with language selection and caching
- [x] Read-only Google Sheets tool via share links (gviz)
- [x] Quick turns without planning or mutating tools
- [x] Prompt stash (`Ctrl+P`), slash commands, and `#journal` / `@stash` refs
- [x] Collapsible tool cards and collapsed thinking traces

---

## Journal

Rich text editor with auto-save, image support, and custom mentions.

### Shipped

- [x] Improve UI, toolbar, and title bar
- [x] Persistence
- [x] Auto-save
- [x] Custom mentions for people, places, things, categories, and more
- [x] Image support with resizing
- [x] Sidebar with categories and `@` filter
- [x] Proper context menu
- [x] Resizable images
- [x] Tauri link opener support for links
- [x] Fix character count updating on switching
- [x] Jump to tag when clicked from the entry list
- [x] Lower opacity of sidebar toggle
- [x] Import/export
- [x] Pin notes
- [x] Add "as context" feature
- [x] Take contextual notes into account in context window calculation
- [x] LLM features
- [x] Store and retrieve as Markdown to optimize token use when used as reference
- [x] Disable grammar check in inline and code blocks
- [x] Toggle between editing and reading
- [x] Copy content
- [x] Add padding at the bottom of the editor
- [x] Auto-scroll to bottom in sessions
- [x] Floating toggle/edit button
- [x] Add typography plugin
- [x] Insert headings menu
- [x] Battle-test LLM features and simplify dialog logic
- [x] Popout support
- [x] YouTube embeds

---

## Tasks

Bento-style task board with drag-and-drop organization.

### Shipped

- [x] Due date visualization
- [x] Fix scrolling
- [x] Bento box styling
- [x] Edit task and move task to project
- [x] Editable projects
- [x] Merge task dialogs
- [x] Merge project dialogs
- [x] Task dependencies
- [x] Custom task order
- [x] Calendar view
- [x] Agent tools for reading and editing the task board
- [x] Card lanes and swipeable board
- [x] Rebuilt calendar as a month grid with a day rail

---

## Interval work

### Shipped

- [x] Implement a basic audio player with controls and playlist support
- [x] Create store & Persist playlist data
- [x] Add simple memo
- [x] Loop one song
- [x] Floating player
- [x] Work on implementing the interval work timer
- [x] Persist the state across navigation by using a context
- [x] Resizable bento layout with drag-and-drop tile arrangement

## Productivity & Tools

### Shipped

- [x] Attach context to chat from other apps
- [x] Text utilities such as summarizer, reworder, and translator
- [x] Markdown diary editor
- [x] Categorized to-do board
- [x] Interval work sessions with timer, audio player, and notes
- [x] Nutrition tools backed by USDA FoodData Central
- [x] Zip backup export (optionally including API keys)
- [x] Session and journal page import/export

### Planned

- [ ] Macroscope - Food tracker

---

## Customization & Aesthetics

### Shipped

- [x] Theme colors
- [x] Command palette-based navigation
- [x] Data-driven palettes with a custom theme editor
- [x] Theme JSON import/export
- [x] Interface scale, font size, corner radius, and reduced motion

---

## User Experience

### Shipped

- [x] Persist toolbar states in settings
- [x] Confirmation dialogs for destructive actions
- [x] Default to current project ID when creating a task
- [x] Text size picker
- [x] Fix delete due date button visibility
- [x] Rename "generate title" to "regenerate title"
- [x] Renamable inbox
- [x] Formatting for new lines
- [x] Customizable radius
- [x] Generate title for session from first message
- [x] Add more settings to chat
- [x] Undo message
- [x] Generate title after LLM response
- [x] Branch out below message
- [x] Solve the no-session state when deleting
- [x] Persist sidebar list grouping state
- [x] Edit message with prune and resend
- [x] Changelogs
- [x] Tauri hot updates and signing for remote updates
- [x] Customizable user & agent identities
- [x] Named model tiers (Monet, Voltaire, Chopin)
- [x] Ignore asset files such as demo screenshots from being packaged
- [x] Adapt syntax highlighting to current selected theme
- [x] Migrate to ai sdk
- [x] Implement tool calling
- [x] Add tool option configuration
- [x] Update content generators to use new primitives (e.g. journal, title gen)
- [x] Add music player toolkit
- [x] Global token count for session
- [x] Performance optimization, memoization, isolate state more
- [x] id based routing for chat & journal
- [x] Tool call grouping for contiguous calls
- [x] Implement tool approval
- [x] Local knowledge base
- [x] Chat vs Agent modes
- [x] Ask user tool
- [x] Todo tool for agent planning
- [x] Make sure the todo roadmap remains visible even when asking for approval
- [x] More local primitives
- [x] Add google sheets toolkit (read-only via gviz)
- [x] better api key gating
- [x] Remove legacy migrations

### Planned

- [ ] Fix scrolling issues while streaming code blocks
- [ ] Inspiration tools
- [ ] Make agents into instances

- [ ] remember & recall tools, that lets the agent store and retrieve relevant context from past conversations
- [ ] Math render tool
- [ ] Custom renderer per tool for write approval (similar to tool calls)
- [ ] Make ui more consistent
- [ ] Make todo expandable in agent bar
- [ ] Super Prompt: a floating prompt for app-wide questions and agentic actions

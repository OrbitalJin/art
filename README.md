# Art

**A local-first desktop app for AI chat, notes, tasks, and focus.**

[![Version](https://img.shields.io/github/v/release/orbitaljin/art?style=flat-square)](https://github.com/OrbitalJin/art/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](LICENSE)

![Art overview](assets/screenshots/overview.png)

Art puts an AI agent next to your journal and task board, so it can work with
your actual context instead of whatever you paste into a browser tab.

## Highlights

- **Chat and Agent workspaces** with chat, research, and tutor modes
- **Agent tools** for tasks, local files, journals, Google Sheets, YouTube transcripts, and nutrition, with configurable access and approval for destructive actions
- **Journal** with rich text, mentions, and notes you can attach as context
- **Tasks** on a drag-and-drop board with dependencies and a calendar
- **Focus timer** with a built-in audio player
- **Search** for web, news, and pages via Exa

![Agent workspace](assets/screenshots/agent.png)

## Install

Download the latest build from [Releases](https://github.com/OrbitalJin/art/releases).

| Platform              | Package                     |
| --------------------- | --------------------------- |
| macOS (Apple Silicon) | `.dmg`                      |
| Windows               | `.exe`, `.msi`              |
| Linux                 | `.AppImage`, `.deb`, `.rpm` |

Art updates itself in-app.

## Setup

1. Add an **Art key** in Settings, or switch to **Your own keys** and add a
   gateway key from [Vercel AI Gateway](https://vercel.com/ai-gateway).
2. Optional: add your own [Exa](https://exa.ai) key for web search, a
   [USDA FoodData Central](https://fdc.nal.usda.gov/api-key-signup.html) key
   for nutrition lookups, and an upload secret for chat attachments.

## Privacy

Your chats, journal entries, tasks, focus sessions, and settings are stored
locally in the app data directory (`com.horijin.dev`: `~/.local/share/` on
Linux, `~/Library/Application Support/` on macOS, `%APPDATA%` on Windows).
Data leaves your machine only when:

- you send a message (to Vercel AI Gateway)
- the agent uses a tool backed by a remote service: web search (Exa), nutrition
  (USDA FoodData Central), Google Sheets (Google's gviz endpoint), or YouTube
  transcripts
- you attach a file to a chat (uploaded to the Art PocketBase instance)
- you use the managed Art key (resolved from PocketBase)
- the app checks for updates, or plays a YouTube video thumbnail/oEmbed

## Development

Built with Tauri, React, TypeScript, Tailwind CSS, and the Vercel AI SDK.
Requires [Bun](https://bun.sh), Rust, and the
[Tauri prerequisites](https://tauri.app/start/prerequisites/).

```bash
git clone https://github.com/OrbitalJin/art.git
cd art
bun install
bunx tauri dev
```

Run `bun run test` and `bun run lint` before opening a pull request.

<details>
<summary>More screenshots</summary>

![Journal](assets/screenshots/journal.png)
![Tasks](assets/screenshots/tasks.png)
![Calendar](assets/screenshots/calendar.png)
![Intervals](assets/screenshots/intervals.png)

</details>

## License

[MIT](LICENSE)

import * as React from "react"
import {
  createHighlighterCore,
  type GrammarState,
  type HighlighterCore,
} from "shiki/core"
import { createJavaScriptRegexEngine } from "shiki/engine/javascript"

// Add the languages you need. Each one loads the first time it is used.
const languages = {
  bash: () => import("shiki/langs/shellscript.mjs"),
  c: () => import("shiki/langs/c.mjs"),
  cpp: () => import("shiki/langs/cpp.mjs"),
  css: () => import("shiki/langs/css.mjs"),
  diff: () => import("shiki/langs/diff.mjs"),
  docker: () => import("shiki/langs/docker.mjs"),
  go: () => import("shiki/langs/go.mjs"),
  html: () => import("shiki/langs/html.mjs"),
  java: () => import("shiki/langs/java.mjs"),
  javascript: () => import("shiki/langs/javascript.mjs"),
  json: () => import("shiki/langs/json.mjs"),
  jsx: () => import("shiki/langs/jsx.mjs"),
  lua: () => import("shiki/langs/lua.mjs"),
  markdown: () => import("shiki/langs/markdown.mjs"),
  python: () => import("shiki/langs/python.mjs"),
  r: () => import("shiki/langs/r.mjs"),
  rust: () => import("shiki/langs/rust.mjs"),
  sql: () => import("shiki/langs/sql.mjs"),
  swift: () => import("shiki/langs/swift.mjs"),
  tsx: () => import("shiki/langs/tsx.mjs"),
  typescript: () => import("shiki/langs/typescript.mjs"),
  xml: () => import("shiki/langs/xml.mjs"),
  yaml: () => import("shiki/langs/yaml.mjs"),
  zig: () => import("shiki/langs/zig.mjs"),
}

const aliases: Record<string, keyof typeof languages> = {
  dockerfile: "docker",
  js: "javascript",
  md: "markdown",
  py: "python",
  sh: "bash",
  shell: "bash",
  shellscript: "bash",
  ts: "typescript",
  yml: "yaml",
  zsh: "bash",
}

/**
 * GitHub Dark's fixed palette mapped onto theme tokens. Shiki still tokenizes
 * with that theme (tokenization is grammar work, not color), but the rendered
 * colors come from the active palette so code blocks follow custom themes.
 */
const SHIKI_COLOR_TOKENS: Record<string, string> = {
  "#6a737d": "var(--muted-foreground)", // comments
  "#f97583":
    "color-mix(in oklab, var(--primary) 78%, var(--foreground))", // keywords, operators
  "#79b8ff":
    "color-mix(in oklab, var(--accent-foreground) 72%, var(--foreground))", // numbers, constants
  "#9ecbff":
    "color-mix(in oklab, var(--accent-foreground) 85%, var(--foreground))", // strings
  "#85e89d":
    "color-mix(in oklab, var(--ring) 72%, var(--foreground))", // strings (other grammars)
  "#b392f0":
    "color-mix(in oklab, var(--ring) 76%, var(--foreground))", // functions, tags
  "#ffab70":
    "color-mix(in oklab, var(--secondary-foreground) 86%, var(--foreground))", // parameters
  "#f8f8f2": "var(--foreground)", // constants
  "#e1e4e8": "var(--foreground)", // plain text
}

interface ColoredToken {
  color?: string
  fontStyle?: number
}

/** Color from the active theme plus the grammar's italic/bold/underline. */
function syntaxStyle(token: ColoredToken): React.CSSProperties {
  const style: React.CSSProperties = {
    color:
      SHIKI_COLOR_TOKENS[(token.color ?? "").toLowerCase()] ??
      "var(--foreground)",
  }
  const fontStyle = token.fontStyle ?? 0
  if (fontStyle & 1) style.fontStyle = "italic"
  if (fontStyle & 2) style.fontWeight = 600
  if (fontStyle & 4) style.textDecoration = "underline"
  return style
}

let highlighter: Promise<HighlighterCore> | undefined

function getHighlighter() {
  highlighter ??= createHighlighterCore({
    themes: [import("shiki/themes/github-dark.mjs")],
    langs: [],
    engine: createJavaScriptRegexEngine({ forgiving: true }),
  })

  return highlighter
}

function getLanguage(language: string) {
  const name = language.toLowerCase()

  if (name === "ansi") {
    return name
  }

  if (name in languages) {
    return name as keyof typeof languages
  }

  return aliases[name] ?? null
}

// Loads a language and returns a highlighter for it, or null for a language
// that is not listed.
export async function loadHighlighter(language: string) {
  const lang = getLanguage(language)

  if (!lang) {
    return null
  }

  const shiki = await getHighlighter()

  if (lang !== "ansi" && !shiki.getLoadedLanguages().includes(lang)) {
    await shiki.loadLanguage(languages[lang])
  }

  return {
    // Returns one React node per line, and the grammar state after the last
    // line. Pass that state back to continue where the code left off.
    highlight(code: string, state?: GrammarState) {
      const tokenize = (text: string) =>
        shiki.codeToTokens(text, {
          lang,
          theme: "github-dark",
          grammarState: state,
        }).tokens

      // ANSI has no grammar state, so each line is tokenized on its own and
      // gets the same colors whether it arrives in one piece or streams.
      const tokens =
        lang === "ansi"
          ? code.split("\n").flatMap((line) => tokenize(line))
          : tokenize(code)

      return {
        lines: tokens.map((line) =>
          line.map((token, index) => (
            <span
              key={index}
              style={syntaxStyle(token)}
            >
              {token.content}
            </span>
          ))
        ),
        state: shiki.getLastGrammarState(tokens),
      }
    },
  }
}

import { useState } from "react";
import {
  Check,
  RotateCcw,
  TriangleAlert,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ThemePreview } from "./theme-visuals";
import { PREVIEW_TABS, type PreviewTab } from "./preview-tabs";
import { cn } from "@/lib/utils";
import { contrastRatio, toHex } from "@/lib/theme/color";
import { resolveIsDark } from "@/lib/theme/css";
import { useThemeStore } from "@/lib/store/use-theme-store";
import {
  THEME_TOKEN_LABELS,
  type PaletteMode,
  type Theme,
  type ThemeTokenKey,
} from "@/lib/theme/types";

const CORE: ThemeTokenKey[] = ["background", "foreground", "primary"];

const GROUPS: ReadonlyArray<{
  title: string;
  hint: string;
  tokens: ThemeTokenKey[];
}> = [
  {
    title: "Surfaces",
    hint: "cards and popovers",
    tokens: ["card", "card-foreground", "popover", "popover-foreground"],
  },
  {
    title: "Text & lines",
    hint: "secondary content",
    tokens: ["muted", "muted-foreground", "border", "input", "ring"],
  },
  {
    title: "Accents & states",
    hint: "selection, actions, errors",
    tokens: [
      "secondary",
      "secondary-foreground",
      "accent",
      "accent-foreground",
      "primary-foreground",
      "destructive",
      "destructive-foreground",
    ],
  },
];

interface Props {
  initial: Theme;
  onSave: (theme: Theme) => void;
  onCancel: () => void;
}

export const ThemeEditor = ({ initial, onSave, onCancel }: Props) => {
  const [draft, setDraft] = useState<Theme>(initial);
  const [mode, setMode] = useState<PaletteMode>(() =>
    resolveIsDark(useThemeStore.getState().mode) ? "dark" : "light",
  );
  const [error, setError] = useState<string | null>(null);
  const [previewTab, setPreviewTab] = useState<PreviewTab>("tasks");
  // The value each token had when its picker was last opened, so reset
  // restores the previous color rather than the theme default.
  const [previous, setPrevious] = useState<Record<string, string>>({});

  const tokens = draft[mode];

  const setToken = (token: ThemeTokenKey, value: string) => {
    setDraft((current) => ({
      ...current,
      [mode]: { ...current[mode], [token]: value },
    }));
  };

  // old = current, captured when a pick begins (before the picker changes it).
  const rememberToken = (token: ThemeTokenKey) => {
    const key = `${mode}:${token}`;
    setPrevious((current) =>
      current[key] === tokens[token]
        ? current
        : { ...current, [key]: tokens[token] },
    );
  };

  const previousColor = (token: ThemeTokenKey) => previous[`${mode}:${token}`];

  const canReset = (token: ThemeTokenKey) => {
    const old = previousColor(token);
    return old !== undefined && old !== tokens[token];
  };

  const resetToken = (token: ThemeTokenKey) => {
    const old = previousColor(token);
    if (old === undefined) return;
    // current = old, without touching the saved previous value.
    setDraft((current) => ({
      ...current,
      [mode]: { ...current[mode], [token]: old },
    }));
  };

  const save = () => {
    const name = draft.name.trim();
    if (!name) {
      setError("Give the theme a name first.");
      return;
    }
    onSave({ ...draft, name });
  };

  const contrastChecks = [
    { label: "Text", a: tokens.foreground, b: tokens.background },
    {
      label: "Muted text",
      a: tokens["muted-foreground"],
      b: tokens.background,
    },
    { label: "On accent", a: tokens["primary-foreground"], b: tokens.primary },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3 border-b pb-3">
        <nav
          aria-label="Breadcrumb"
          className="flex min-w-0 items-center gap-1.5 text-xs"
        >
          <button
            type="button"
            onClick={onCancel}
            className="cursor-pointer rounded px-1 py-0.5 text-xs font-medium text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            Appearance
          </button>
          <span aria-hidden className="text-muted-foreground/50">
            /
          </span>
          <button
            type="button"
            onClick={onCancel}
            className="cursor-pointer rounded px-1 py-0.5 text-xs font-medium text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            Themes
          </button>
          <span aria-hidden className="text-muted-foreground/50">
            /
          </span>
          <Input
            value={draft.name}
            onChange={(event) => {
              setDraft((current) => ({
                ...current,
                name: event.target.value,
              }));
              setError(null);
            }}
            aria-label="Theme name"
            className="h-6 w-auto max-w-56 min-w-8 border-transparent bg-transparent px-1 py-0 text-xs font-medium text-muted-foreground shadow-none hover:border-border hover:text-foreground focus-visible:bg-background focus-visible:text-foreground dark:bg-transparent"
            style={{
              width: `calc(${Math.max(6, draft.name.length + 1)}ch + 0.5rem)`,
            }}
          />
          <span className="shrink-0 rounded bg-muted px-1 py-0.5 text-3xs font-semibold tracking-wide text-muted-foreground uppercase">
            Custom
          </span>
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <Button variant="ghost" size="sm" onClick={onCancel}>
            Cancel
          </Button>
          <Button size="sm" onClick={save}>
            Save theme
          </Button>
        </div>
      </div>

      {error ? (
        <p className="rounded-md bg-destructive/10 px-2.5 py-1.5 text-xs text-destructive">
          {error}
        </p>
      ) : null}

      <div className="grid gap-6 sm:grid-cols-[minmax(0,1fr)_280px]">
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex flex-col gap-1.5">
              <span className="text-2xs font-semibold text-muted-foreground">
                Editing
              </span>
              <div className="inline-flex items-center rounded-lg border border-border/70 bg-muted/50 p-0.5">
                {(["light", "dark"] as const).map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setMode(value)}
                    aria-pressed={mode === value}
                    className={cn(
                      "h-7 cursor-pointer rounded-md px-3 text-xs capitalize outline-none",
                      "focus-visible:ring-2 focus-visible:ring-ring/50",
                      mode === value
                        ? "bg-background text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {value}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <section className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-2xs font-semibold text-muted-foreground">
                Core colors
              </h3>
              <span className="text-2xs text-muted-foreground/70">
                background, text, accent
              </span>
            </div>
            <div className="flex flex-col gap-2 rounded-lg border border-border/60 bg-card p-3">
              {CORE.map((token) => {
                const value = tokens[token];
                const hex = toHex(value);
                return (
                  <div key={token} className="flex items-center gap-3">
                    <label className="relative size-7 shrink-0 cursor-pointer overflow-hidden rounded-md border border-border">
                      <span
                        className="absolute inset-0"
                        style={{ background: value }}
                      />
                      <input
                        type="color"
                        aria-label={THEME_TOKEN_LABELS[token]}
                        value={hex ?? "#000000"}
                        onPointerDown={() => rememberToken(token)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ")
                            rememberToken(token);
                        }}
                        onChange={(event) =>
                          setToken(token, event.target.value)
                        }
                        className="absolute inset-0 size-full cursor-pointer opacity-0"
                      />
                    </label>
                    <span className="min-w-0 flex-1 truncate text-xs">
                      {THEME_TOKEN_LABELS[token]}
                    </span>
                    <span className="w-16 shrink-0 text-right font-mono text-2xs text-muted-foreground">
                      {hex ?? value}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => resetToken(token)}
                      disabled={!canReset(token)}
                      aria-label={`Reset ${THEME_TOKEN_LABELS[token]} to previous color`}
                      title="Reset to previous color"
                      className={cn(
                        "shrink-0",
                        !canReset(token) && "invisible",
                      )}
                    >
                      <RotateCcw />
                    </Button>
                  </div>
                );
              })}
            </div>
          </section>

          {GROUPS.map((group) => (
            <section key={group.title} className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-2xs font-semibold text-muted-foreground">
                  {group.title}
                </h3>
                <span className="text-2xs text-muted-foreground/70">
                  {group.hint}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {group.tokens.map((token) => {
                  const value = tokens[token];
                  const hex = toHex(value);
                  const resettable = canReset(token);
                  return (
                    <div
                      key={token}
                      className="relative flex min-w-0 items-center rounded-md border border-border/70 bg-card hover:border-border"
                    >
                      <label
                        className={cn(
                          "relative flex min-w-0 flex-1 cursor-pointer items-center gap-2 px-2 py-1.5",
                          resettable && "pr-7",
                        )}
                      >
                        <span
                          className="size-3.5 shrink-0 rounded-[3px] border border-border"
                          style={{ background: value }}
                        />
                        <span className="truncate text-2xs text-muted-foreground">
                          {THEME_TOKEN_LABELS[token]}
                        </span>
                        <input
                          type="color"
                          aria-label={THEME_TOKEN_LABELS[token]}
                          value={hex ?? "#000000"}
                          onPointerDown={() => rememberToken(token)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ")
                              rememberToken(token);
                          }}
                          onChange={(event) =>
                            setToken(token, event.target.value)
                          }
                          className="absolute inset-0 size-full cursor-pointer opacity-0"
                        />
                      </label>
                      {resettable ? (
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          onClick={() => resetToken(token)}
                          aria-label={`Reset ${THEME_TOKEN_LABELS[token]} to previous color`}
                          title="Reset to previous color"
                          className="absolute top-1/2 right-0.5 z-10 -translate-y-1/2"
                        >
                          <RotateCcw />
                        </Button>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}

          <div className="flex flex-wrap gap-1.5">
            {contrastChecks.map((check) => {
              const ratio = contrastRatio(check.a, check.b);
              const ok = ratio >= 4.5;
              return (
                <span
                  key={check.label}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-md px-2 py-1 text-2xs font-medium",
                    ok
                      ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                      : "bg-amber-500/10 text-amber-600 dark:text-amber-400",
                  )}
                >
                  {ok ? (
                    <Check className="size-3" />
                  ) : (
                    <TriangleAlert className="size-3" />
                  )}
                  {check.label} {ratio.toFixed(1)}:1
                </span>
              );
            })}
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-2 sm:sticky sm:top-0 sm:self-start">
          <div className="flex items-center justify-between gap-2">
            <span className="text-2xs font-semibold text-muted-foreground">
              Preview
            </span>
            <div
              role="tablist"
              aria-label="Preview surface"
              className="inline-flex items-center rounded-lg border border-border/70 bg-muted/50 p-0.5"
            >
              {PREVIEW_TABS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  role="tab"
                  aria-selected={previewTab === option.value}
                  onClick={() => setPreviewTab(option.value)}
                  className={cn(
                    "h-6 cursor-pointer rounded-md px-2 text-2xs outline-none",
                    "focus-visible:ring-2 focus-visible:ring-ring/50",
                    previewTab === option.value
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
          <ThemePreview theme={draft} mode={mode} tab={previewTab} />
        </div>
      </div>
    </div>
  );
};

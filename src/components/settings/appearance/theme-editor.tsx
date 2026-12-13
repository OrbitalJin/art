import { useState } from "react";
import { ArrowLeft, Check, TriangleAlert, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ThemePreview } from "./theme-visuals";
import { cn } from "@/lib/utils";
import { contrastRatio, deriveTokens, toHex } from "@/lib/theme/color";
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

  const tokens = draft[mode];

  const setToken = (token: ThemeTokenKey, value: string) => {
    setDraft((current) => ({
      ...current,
      [mode]: { ...current[mode], [token]: value },
    }));
  };

  const derive = () => {
    setDraft((current) => ({
      ...current,
      [mode]: deriveTokens(mode, {
        background: current[mode].background,
        foreground: current[mode].foreground,
        primary: current[mode].primary,
      }),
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
        <div className="flex min-w-0 items-center gap-2">
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Back to themes"
            onClick={onCancel}
          >
            <ArrowLeft />
          </Button>
          <div className="min-w-0">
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
              className="h-8 w-56 text-sm font-semibold"
            />
            <p className="mt-1 text-[11px] text-muted-foreground">
              Custom theme · saved on this device
            </p>
          </div>
        </div>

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
              <span className="text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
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
            <Button
              variant="ghost"
              size="xs"
              onClick={derive}
              title="Rebuild every other token in this mode from background, text, and accent"
            >
              <Wand2 />
              Derive tokens
            </Button>
          </div>

          <section className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
                Core colors
              </h3>
              <span className="text-[10px] text-muted-foreground/70">
                background, text, accent
              </span>
            </div>
            <div className="flex flex-col gap-2 rounded-lg border border-border/60 bg-card/30 p-3">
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
                        onChange={(event) =>
                          setToken(token, event.target.value)
                        }
                        className="absolute inset-0 size-full cursor-pointer opacity-0"
                      />
                    </label>
                    <span className="min-w-0 flex-1 truncate text-xs">
                      {THEME_TOKEN_LABELS[token]}
                    </span>
                    <span className="w-16 shrink-0 text-right font-mono text-[10px] text-muted-foreground">
                      {hex ?? value}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          {GROUPS.map((group) => (
            <section key={group.title} className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
                  {group.title}
                </h3>
                <span className="text-[10px] text-muted-foreground/70">
                  {group.hint}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {group.tokens.map((token) => {
                  const value = tokens[token];
                  const hex = toHex(value);
                  return (
                    <label
                      key={token}
                      className="relative flex min-w-0 cursor-pointer items-center gap-2 rounded-md border border-border/70 bg-card/40 px-2 py-1.5 hover:border-border"
                    >
                      <span
                        className="size-3.5 shrink-0 rounded-[3px] border border-black/10"
                        style={{ background: value }}
                      />
                      <span className="truncate text-[10px] text-muted-foreground">
                        {THEME_TOKEN_LABELS[token]}
                      </span>
                      <input
                        type="color"
                        aria-label={THEME_TOKEN_LABELS[token]}
                        value={hex ?? "#000000"}
                        onChange={(event) =>
                          setToken(token, event.target.value)
                        }
                        className="absolute inset-0 size-full cursor-pointer opacity-0"
                      />
                    </label>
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
                    "inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-medium",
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
          <ThemePreview theme={draft} mode={mode} />
          <p className="text-center text-[10px] text-muted-foreground/80">
            Preview uses this theme&apos;s real tokens — nothing is hardcoded.
          </p>
        </div>
      </div>
    </div>
  );
};

import { cn } from "@/lib/utils";
import type {
  PaletteMode,
  Theme,
  ThemeMode,
  ThemeTokens,
} from "@/lib/theme/types";

const MODES: ReadonlyArray<{ value: ThemeMode; label: string }> = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

const GLOBE_SHADOW =
  "inset 0 1px 1px rgb(255 255 255 / 0.35), inset -2px -6px 12px rgb(0 0 0 / 0.22), 0 1px 2px rgb(0 0 0 / 0.2)";

/** The little gradient orb used for a single palette variant. */
export const ThemeGlobe = ({
  tokens,
  className,
}: {
  tokens: ThemeTokens;
  className?: string;
}) => (
  <span
    aria-hidden
    className={cn(
      "size-9 shrink-0 rounded-full border border-white/10",
      className,
    )}
    style={{
      background: `radial-gradient(115% 115% at 31% 20%, ${tokens.primary}, ${tokens.background} 74%)`,
      boxShadow: GLOBE_SHADOW,
    }}
  />
);

/** Tiny structural preview of the app, painted with a palette. */
const PaletteShot = ({ tokens }: { tokens: ThemeTokens }) => (
  <div
    className="flex h-full min-w-0 flex-1 overflow-hidden"
    style={{ background: tokens.background }}
  >
    <div
      className="w-2.5 shrink-0 border-r"
      style={{ background: tokens.card, borderColor: tokens.border }}
    />
    <div className="flex min-w-0 flex-1 flex-col gap-[3px] p-1.5">
      <div className="flex items-center gap-1">
        <span
          className="size-1 rounded-full"
          style={{ background: tokens.primary }}
        />
        <span
          className="h-[2px] w-6 rounded-full"
          style={{ background: tokens.foreground, opacity: 0.4 }}
        />
      </div>
      <span
        className="h-[3px] w-4/5 rounded-full"
        style={{ background: tokens.foreground, opacity: 0.18 }}
      />
      <span
        className="h-[3px] w-2/3 rounded-full"
        style={{ background: tokens.foreground, opacity: 0.14 }}
      />
      <span
        className="mt-auto h-1.5 w-3/5 rounded"
        style={{ background: tokens.primary, opacity: 0.9 }}
      />
    </div>
  </div>
);

export const ModePicker = ({
  mode,
  theme,
  onChange,
}: {
  mode: ThemeMode;
  theme: Theme;
  onChange: (mode: ThemeMode) => void;
}) => (
  <div
    role="radiogroup"
    aria-label="Color scheme"
    className="grid grid-cols-3 gap-2.5"
  >
    {MODES.map((option) => {
      const selected = mode === option.value;
      return (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={selected}
          onClick={() => onChange(option.value)}
          className={cn(
            "flex cursor-pointer flex-col gap-1.5 rounded-lg border p-1.5 text-center transition-colors",
            selected
              ? "border-ring bg-card ring-2 ring-ring/20"
              : "border-border/60 bg-card hover:border-border",
          )}
        >
          <div className="flex h-16 overflow-hidden rounded-md border border-border/60">
            {option.value === "system" ? (
              <>
                <PaletteShot tokens={theme.light} />
                <span className="w-px shrink-0 bg-border/60" />
                <PaletteShot tokens={theme.dark} />
              </>
            ) : (
              <PaletteShot tokens={theme[option.value]} />
            )}
          </div>
          <span
            className={cn(
              "pb-0.5 text-[11px]",
              selected
                ? "font-medium text-foreground"
                : "text-muted-foreground",
            )}
          >
            {option.label}
          </span>
        </button>
      );
    })}
  </div>
);

const Stat = ({
  value,
  label,
  tokens,
}: {
  value: string;
  label: string;
  tokens: ThemeTokens;
}) => (
  <div
    className="rounded-md border px-1.5 py-1"
    style={{ borderColor: tokens.border, background: tokens.card }}
  >
    <div
      className="text-[9px] font-semibold"
      style={{ color: tokens.foreground }}
    >
      {value}
    </div>
    <div className="text-[7px]" style={{ color: tokens["muted-foreground"] }}>
      {label}
    </div>
  </div>
);

/**
 * A miniature of the actual app — rail, thread, code block, composer — painted
 * from the palette being edited. No hardcoded colors, so it is a real preview
 * of the token set rather than a stylized swatch.
 */
export const ThemePreview = ({
  theme,
  mode,
}: {
  theme: Theme;
  mode: PaletteMode;
}) => {
  const t = theme[mode];
  const keywordColor = `color-mix(in oklab, ${t.primary} 78%, ${t.foreground})`;
  const stringColor = `color-mix(in oklab, ${t["accent-foreground"]} 85%, ${t.foreground})`;
  const functionColor = `color-mix(in oklab, ${t.ring} 76%, ${t.foreground})`;

  return (
    <div
      className="overflow-hidden rounded-lg border mt-2"
      style={{
        borderColor: t.border,
        background: t.background,
        color: t.foreground,
      }}
    >
      <div className="flex h-[330px]">
        <div
          className="flex w-9 shrink-0 flex-col items-center gap-2 border-r py-2"
          style={{ borderColor: t.border, background: t.card }}
        >
          <span
            className="size-3.5 rounded"
            style={{
              background: `linear-gradient(140deg, ${t.primary}, ${t.accent})`,
            }}
          />
          <span
            className="size-3 rounded-[3px]"
            style={{ background: t.primary }}
          />
          <span
            className="size-3 rounded-[3px]"
            style={{ background: t.foreground, opacity: 0.18 }}
          />
          <span
            className="size-3 rounded-[3px]"
            style={{ background: t.foreground, opacity: 0.18 }}
          />
        </div>

        <div className="flex min-w-0 flex-1 flex-col">
          <div
            className="flex h-8 shrink-0 items-center justify-between border-b px-2.5"
            style={{ borderColor: t.border, background: t.card }}
          >
            <span className="text-[10px] font-semibold">Journal</span>
            <span
              className="rounded-full border px-1.5 py-px text-[7px]"
              style={{ borderColor: t.border, color: t["muted-foreground"] }}
            >
              Today
            </span>
          </div>

          <div className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-hidden p-2.5">
            <div
              className="max-w-[84%] self-end rounded-lg rounded-br-sm px-2 py-1 text-[9px] font-medium"
              style={{ background: t.primary, color: t["primary-foreground"] }}
            >
              What patterns showed up this week?
            </div>

            <div className="flex gap-1.5">
              <span
                className="size-4 shrink-0 rounded-full"
                style={{
                  background: `linear-gradient(140deg, ${t.primary}, ${t.accent})`,
                }}
              />
              <div className="min-w-0 space-y-1.5">
                <p className="text-[9px] leading-snug">
                  Three wins and one recurring pattern:
                </p>
                <div
                  className="rounded-md border px-1.5 py-1 font-mono text-[7.5px] leading-relaxed"
                  style={{
                    borderColor: t.border,
                    background: t.popover,
                    color: t["popover-foreground"],
                  }}
                >
                  <span style={{ color: keywordColor }}>const</span>{" "}
                  <span style={{ color: functionColor }}>focus</span>{" "}
                  <span style={{ color: t["muted-foreground"] }}>=</span>{" "}
                  <span style={{ color: stringColor }}>
                    &quot;deep work&quot;
                  </span>
                  <span style={{ color: t["muted-foreground"] }}>;</span>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  <Stat value="4" label="sessions" tokens={t} />
                  <Stat value="2h 40m" label="deep work" tokens={t} />
                  <Stat value="9 days" label="streak" tokens={t} />
                </div>
              </div>
            </div>

            <div
              className="mt-auto flex items-center justify-between rounded-lg border px-2 py-1.5 text-[8px]"
              style={{
                borderColor: t.border,
                background: t.input,
                color: t["muted-foreground"],
              }}
            >
              <span>Ask anything…</span>
              <span
                className="flex size-4 items-center justify-center rounded-full text-[9px] font-bold"
                style={{
                  background: t.primary,
                  color: t["primary-foreground"],
                }}
              >
                ↑
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

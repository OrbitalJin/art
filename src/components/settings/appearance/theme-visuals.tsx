import type { ReactNode } from "react";
import { Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import type {
  PaletteMode,
  Theme,
  ThemeMode,
  ThemeTokens,
} from "@/lib/theme/types";
import type { PreviewTab } from "./preview-tabs";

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
              "pb-0.5 text-2xs",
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
      className="text-3xs font-semibold"
      style={{ color: tokens.foreground }}
    >
      {value}
    </div>
    <div className="text-3xs" style={{ color: tokens["muted-foreground"] }}>
      {label}
    </div>
  </div>
);

const Rail = ({ tokens: t }: { tokens: ThemeTokens }) => (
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
);

/** Shared miniature window: rail, title bar, and a palette-painted body. */
const Frame = ({
  tokens: t,
  title,
  chip,
  children,
}: {
  tokens: ThemeTokens;
  title: string;
  chip: string;
  children: ReactNode;
}) => (
  <div
    className="mt-2 overflow-hidden rounded-lg border"
    style={{
      borderColor: t.border,
      background: t.background,
      color: t.foreground,
    }}
  >
    <div className="flex h-[20.625rem]">
      <Rail tokens={t} />
      <div className="flex min-w-0 flex-1 flex-col">
        <div
          className="flex h-8 shrink-0 items-center justify-between border-b px-2.5"
          style={{ borderColor: t.border, background: t.card }}
        >
          <span className="truncate text-2xs font-semibold">{title}</span>
          <span
            className="shrink-0 rounded-full border px-1.5 py-px text-3xs"
            style={{ borderColor: t.border, color: t["muted-foreground"] }}
          >
            {chip}
          </span>
        </div>
        {children}
      </div>
    </div>
  </div>
);

const ChatPreview = ({ tokens: t }: { tokens: ThemeTokens }) => {
  const keywordColor = `color-mix(in oklab, ${t.primary} 78%, ${t.foreground})`;
  const stringColor = `color-mix(in oklab, ${t["accent-foreground"]} 85%, ${t.foreground})`;
  const functionColor = `color-mix(in oklab, ${t.ring} 76%, ${t.foreground})`;

  return (
    <Frame tokens={t} title="Gala planning" chip="Today">
      <div className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-hidden p-2.5">
        <div
          className="max-w-[84%] self-end rounded-lg rounded-br-sm px-2 py-1 text-3xs font-medium"
          style={{ background: t.primary, color: t["primary-foreground"] }}
        >
          Which pony should plan the Gala?
        </div>

        <div className="flex gap-1.5">
          <span
            className="size-4 shrink-0 rounded-full"
            style={{
              background: `linear-gradient(140deg, ${t.primary}, ${t.accent})`,
            }}
          />
          <div className="min-w-0 space-y-1.5">
            <p className="text-3xs leading-snug">
              Three ponies and one friendship lesson:
            </p>
            <div
              className="rounded-md border px-1.5 py-1 font-mono text-3xs leading-relaxed"
              style={{
                borderColor: t.border,
                background: t.popover,
                color: t["popover-foreground"],
              }}
            >
              <span style={{ color: keywordColor }}>const</span>{" "}
              <span style={{ color: functionColor }}>spell</span>{" "}
              <span style={{ color: t["muted-foreground"] }}>=</span>{" "}
              <span style={{ color: stringColor }}>&quot;friendship&quot;</span>
              <span style={{ color: t["muted-foreground"] }}>;</span>
            </div>
            <div className="grid grid-cols-3 gap-1">
              <Stat value="6" label="friends" tokens={t} />
              <Stat value="1" label="gala" tokens={t} />
              <Stat value="3" label="lessons" tokens={t} />
            </div>
          </div>
        </div>

        <div
          className="mt-auto flex items-center justify-between rounded-lg border px-2 py-1.5 text-3xs"
          style={{
            borderColor: t.border,
            background: t.input,
            color: t["muted-foreground"],
          }}
        >
          <span>Ask anypony…</span>
          <span
            className="flex size-4 items-center justify-center rounded-full text-3xs font-bold"
            style={{ background: t.primary, color: t["primary-foreground"] }}
          >
            ↑
          </span>
        </div>
      </div>
    </Frame>
  );
};

const JournalPreview = ({ tokens: t }: { tokens: ThemeTokens }) => (
  <Frame tokens={t} title="Journal" chip="Today">
    <div className="relative flex min-h-0 flex-1 flex-col gap-1.5 overflow-hidden p-2.5">
      <p className="text-xs font-semibold">A day in Ponyville</p>
      <p className="text-3xs leading-snug">
        Morning at Sugarcube Corner with Pinkie, then a walk past the
        Carousel Boutique.{" "}
        <span
          style={{
            background: `color-mix(in oklab, ${t.primary} 28%, transparent)`,
          }}
        >
          Rarity had opinions
        </span>
        .
      </p>
      <div
        className="rounded-r-md border-l-2 py-1 pl-2"
        style={{
          borderColor: t.primary,
          background: t.accent,
          color: t["accent-foreground"],
        }}
      >
        <p className="text-3xs font-medium">Friendship lesson</p>
        <p className="text-3xs opacity-80">Twilight says: friendship is magic.</p>
      </div>
      <div className="space-y-1 pt-0.5">
        {[0.9, 0.72, 0.55].map((width, index) => (
          <span
            key={index}
            className="block h-[3px] rounded-full"
            style={{
              width: `${width * 100}%`,
              background: t.foreground,
              opacity: 0.16,
            }}
          />
        ))}
      </div>
      <div className="mt-auto flex justify-end">
        <div
          className="flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-3xs"
          style={{
            borderColor: t.border,
            background: t.card,
            color: t["muted-foreground"],
          }}
        >
          <span>−</span>
          <span>100%</span>
          <span>+</span>
          <span
            className="flex size-4 items-center justify-center rounded-full"
            style={{ background: t.accent, color: t["accent-foreground"] }}
          >
            ✎
          </span>
        </div>
      </div>
    </div>
  </Frame>
);

const TaskRow = ({
  tokens: t,
  title,
  project,
  due,
  energy,
  done,
}: {
  tokens: ThemeTokens;
  title: string;
  project?: string;
  due: string;
  energy: string;
  done?: boolean;
}) => (
  <div
    className="rounded-lg border px-2 py-1.5"
    style={{ borderColor: t.border, background: t.card }}
  >
    <p
      className={cn("truncate text-3xs", done && "line-through opacity-60")}
      style={{ color: done ? t["muted-foreground"] : t.foreground }}
    >
      {title}
    </p>
    <div
      className="mt-0.5 flex items-center gap-1.5 text-3xs"
      style={{ color: t["muted-foreground"] }}
    >
      {project ? <span className="max-w-16 truncate">{project}</span> : null}
      {project ? (
        <span aria-hidden className="size-0.5 rounded-full bg-current" />
      ) : null}
      <span
        className="shrink-0 font-mono text-3xs"
        style={{ color: done ? t["muted-foreground"] : t.primary }}
      >
        {due}
      </span>
      <span
        className="ml-auto flex shrink-0 items-center gap-1"
        style={{ color: done ? t["muted-foreground"] : t.primary }}
      >
        <Zap strokeWidth={2.25} className="size-2.5" />
        <span className="font-mono text-3xs tabular-nums">{energy}</span>
      </span>
    </div>
  </div>
);

const GroupLabel = ({
  tokens: t,
  children,
  count,
}: {
  tokens: ThemeTokens;
  children: ReactNode;
  count: number;
}) => (
  <div
    className="flex items-center gap-1 text-3xs font-semibold tracking-wide uppercase"
    style={{ color: t["muted-foreground"] }}
  >
    {children}
    <span className="opacity-70">{count}</span>
  </div>
);

const TasksPreview = ({ tokens: t }: { tokens: ThemeTokens }) => (
  <Frame tokens={t} title="Ponyville" chip="Stream">
    <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-hidden p-2.5">
      <GroupLabel tokens={t} count={2}>
        Overdue
      </GroupLabel>
      <TaskRow
        tokens={t}
        title="Deliver the Gala invitations"
        project="Twilight"
        due="overdue · nov 12"
        energy="2/5"
      />
      <TaskRow
        tokens={t}
        title="Help Pinkie restock cupcakes"
        project="Sugarcube"
        due="overdue · nov 14"
        energy="4/5"
      />

      <GroupLabel tokens={t} count={1}>
        Today
      </GroupLabel>
      <TaskRow
        tokens={t}
        title="Flying practice with Rainbow Dash"
        project="Cloudsdale"
        due="today"
        energy="3/5"
      />

      <GroupLabel tokens={t} count={1}>
        Later
      </GroupLabel>
      <TaskRow
        tokens={t}
        title="Write to Princess Celestia"
        project="Spike"
        due="nov 18"
        energy="1/5"
        done
      />

      <div
        className="mt-auto flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-3xs"
        style={{
          borderColor: t.border,
          background: t.input,
          color: t["muted-foreground"],
        }}
      >
        <span
          className="flex size-4 items-center justify-center rounded-full text-3xs font-bold"
          style={{ background: t.primary, color: t["primary-foreground"] }}
        >
          +
        </span>
        Add a chore…
      </div>
    </div>
  </Frame>
);

/**
 * A miniature of the actual app — rail, thread, code block, composer — painted
 * from the palette being edited. No hardcoded colors, so it is a real preview
 * of the token set rather than a stylized swatch.
 */
export const ThemePreview = ({
  theme,
  mode,
  tab,
}: {
  theme: Theme;
  mode: PaletteMode;
  tab: PreviewTab;
}) => {
  const t = theme[mode];

  if (tab === "chat") return <ChatPreview tokens={t} />;
  if (tab === "journal") return <JournalPreview tokens={t} />;
  return <TasksPreview tokens={t} />;
};

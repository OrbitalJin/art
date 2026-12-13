import type { PaletteMode, ThemeTokens } from "./types";

interface Rgb {
  r: number;
  g: number;
  b: number;
  a: number;
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

const hex2 = (value: number) =>
  Math.round(clamp01(value) * 255)
    .toString(16)
    .padStart(2, "0");

const number = (value: string): number | null => {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : null;
};

function parseHex(input: string): Rgb | null {
  const hex = input.slice(1);
  if (![3, 4, 6, 8].includes(hex.length)) return null;
  if (!/^[0-9a-f]+$/i.test(hex)) return null;

  const expand = (value: string) => (value.length === 1 ? value + value : value);
  const parts =
    hex.length <= 4
      ? hex.split("").map((part) => Number.parseInt(expand(part), 16) / 255)
      : hex
          .match(/.{2}/g)!
          .map((part) => Number.parseInt(part, 16) / 255);

  return {
    r: parts[0],
    g: parts[1],
    b: parts[2],
    a: parts[3] ?? 1,
  };
}

function parseRgb(input: string): Rgb | null {
  const match = input.match(/^rgba?\((.*)\)$/i);
  if (!match) return null;

  const [channels, alpha] = match[1].split("/");
  const values = channels
    .trim()
    .replace(/,/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map(number);
  if (values.length < 3 || values.some((value) => value === null)) return null;

  const [r, g, b] = values as number[];
  const a = alpha
    ? alpha.trim().endsWith("%")
      ? (number(alpha) ?? 100) / 100
      : (number(alpha) ?? 1)
    : values[3] ?? 1;

  return { r: clamp01(r / 255), g: clamp01(g / 255), b: clamp01(b / 255), a };
}

function parseHsl(input: string): Rgb | null {
  const match = input.match(/^hsla?\((.*)\)$/i);
  if (!match) return null;

  const [channels, alpha] = match[1].split("/");
  const values = channels
    .trim()
    .replace(/,/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  if (values.length < 3) return null;

  const hue = number(values[0]);
  const saturation = number(values[1]?.replace("%", "") ?? "");
  const lightness = number(values[2]?.replace("%", "") ?? "");
  if (hue === null || saturation === null || lightness === null) return null;

  const s = clamp01(saturation / 100);
  const l = clamp01(lightness / 100);
  const a = alpha
    ? alpha.trim().endsWith("%")
      ? (number(alpha) ?? 100) / 100
      : (number(alpha) ?? 1)
    : values[3] !== undefined
      ? (number(values[3]) ?? 1)
      : 1;

  const chroma = (1 - Math.abs(2 * l - 1)) * s;
  const huePrime = (((hue % 360) + 360) % 360) / 60;
  const x = chroma * (1 - Math.abs((huePrime % 2) - 1));
  const m = l - chroma / 2;

  const [r, g, b] =
    huePrime < 1
      ? [chroma, x, 0]
      : huePrime < 2
        ? [x, chroma, 0]
        : huePrime < 3
          ? [0, chroma, x]
          : huePrime < 4
            ? [0, x, chroma]
            : huePrime < 5
              ? [x, 0, chroma]
              : [chroma, 0, x];

  return { r: r + m, g: g + m, b: b + m, a };
}

const linearToSrgb = (value: number) =>
  value <= 0.0031308
    ? 12.92 * value
    : 1.055 * Math.pow(value, 1 / 2.4) - 0.055;

const srgbToLinear = (value: number) =>
  value <= 0.04045 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4);

function parseOklch(input: string): Rgb | null {
  const match = input.match(/^oklch\((.*)\)$/i);
  if (!match) return null;

  const [channels, alpha] = match[1].split("/");
  const values = channels.trim().split(/\s+/).filter(Boolean);
  if (values.length < 3) return null;

  const lRaw = number(values[0]);
  const cRaw = number(values[1]);
  const hRaw = number(values[2]?.replace(/deg$/i, "") ?? "");
  if (lRaw === null || cRaw === null || hRaw === null) return null;

  const L = values[0].endsWith("%") ? lRaw / 100 : lRaw;
  const C = values[1].endsWith("%") ? (cRaw / 100) * 0.4 : cRaw;
  const H = (hRaw * Math.PI) / 180;
  const a = alpha
    ? alpha.trim().endsWith("%")
      ? (number(alpha) ?? 100) / 100
      : (number(alpha) ?? 1)
    : 1;

  const aLab = C * Math.cos(H);
  const bLab = C * Math.sin(H);

  const l_ = L + 0.3963377774 * aLab + 0.2158037573 * bLab;
  const m_ = L - 0.1055613458 * aLab - 0.0638541728 * bLab;
  const s_ = L - 0.0894841775 * aLab - 1.291485548 * bLab;

  const l = l_ ** 3;
  const m = m_ ** 3;
  const s = s_ ** 3;

  const r = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const b = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;

  return {
    r: clamp01(linearToSrgb(r)),
    g: clamp01(linearToSrgb(g)),
    b: clamp01(linearToSrgb(b)),
    a,
  };
}

let canvasContext: CanvasRenderingContext2D | null | undefined;

/**
 * Last-resort parser for named colors and anything else the engine
 * understands but the hand-written parsers above do not.
 */
function parseWithCanvas(input: string): Rgb | null {
  if (typeof document === "undefined") return null;

  if (canvasContext === undefined) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    canvasContext = canvas.getContext("2d", { willReadFrequently: true });
  }
  if (!canvasContext) return null;

  canvasContext.clearRect(0, 0, 1, 1);
  canvasContext.fillStyle = "#000";
  canvasContext.fillStyle = input;
  canvasContext.fillRect(0, 0, 1, 1);

  const [r, g, b, a] = canvasContext.getImageData(0, 0, 1, 1).data;
  return { r: r / 255, g: g / 255, b: b / 255, a: a / 255 };
}

/** Parse any CSS color the app may encounter into normalized sRGB. */
export function parseColor(input: string): Rgb | null {
  const value = input.trim();
  if (!value) return null;

  if (value.startsWith("#")) return parseHex(value);
  if (/^rgba?\(/i.test(value)) return parseRgb(value);
  if (/^hsla?\(/i.test(value)) return parseHsl(value);
  if (/^oklch\(/i.test(value)) return parseOklch(value);

  return parseWithCanvas(value);
}

/** Render a CSS color as `#rrggbb`, or `null` if it cannot be parsed. */
export function toHex(input: string): string | null {
  const rgb = parseColor(input);
  if (!rgb) return null;
  return `#${hex2(rgb.r)}${hex2(rgb.g)}${hex2(rgb.b)}`;
}

/** Mix two colors in sRGB. `weight` is how much of `b` ends up in the mix. */
export function mix(a: string, b: string, weight: number): string {
  const left = parseColor(a);
  const right = parseColor(b);
  if (!left || !right) return a;

  const t = clamp01(weight);
  return `#${hex2(left.r + (right.r - left.r) * t)}${hex2(
    left.g + (right.g - left.g) * t,
  )}${hex2(left.b + (right.b - left.b) * t)}`;
}

function luminance(rgb: Rgb): number {
  return (
    0.2126 * srgbToLinear(rgb.r) +
    0.7152 * srgbToLinear(rgb.g) +
    0.0722 * srgbToLinear(rgb.b)
  );
}

export function contrastRatio(a: string, b: string): number {
  const left = parseColor(a);
  const right = parseColor(b);
  if (!left || !right) return 0;

  const la = luminance(left);
  const lb = luminance(right);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** The more readable of white and black on top of `background`. */
export function bestForeground(background: string): "#ffffff" | "#000000" {
  return contrastRatio(background, "#ffffff") >=
    contrastRatio(background, "#000000")
    ? "#ffffff"
    : "#000000";
}

/**
 * Rebuild every non-core token from three picks: background, text, and accent.
 * This is the "start from a vibe" path in the theme editor; users can then
 * override any individual token.
 */
export function deriveTokens(
  mode: PaletteMode,
  core: Pick<ThemeTokens, "background" | "foreground" | "primary">,
): ThemeTokens {
  const { background, foreground, primary } = core;
  const dark = mode === "dark";
  const surface = dark ? mix(background, "#ffffff", 0.04) : background;
  const mutedSurface = mix(background, foreground, dark ? 0.08 : 0.06);
  const border = mix(background, foreground, dark ? 0.18 : 0.14);
  const destructive = dark ? "#f87171" : "#dc2626";

  return {
    background,
    foreground,
    card: surface,
    "card-foreground": foreground,
    popover: dark ? mix(background, "#ffffff", 0.06) : "#ffffff",
    "popover-foreground": foreground,
    primary,
    "primary-foreground": bestForeground(primary),
    secondary: mix(background, primary, dark ? 0.22 : 0.12),
    "secondary-foreground": mix(foreground, primary, 0.1),
    muted: mutedSurface,
    "muted-foreground": mix(foreground, background, 0.42),
    accent: mix(background, primary, dark ? 0.24 : 0.14),
    "accent-foreground": mix(foreground, primary, 0.16),
    destructive,
    "destructive-foreground": bestForeground(destructive),
    border,
    input: border,
    ring: primary,
  };
}

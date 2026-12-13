import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { BUILTIN_THEMES } from "../src/lib/theme/builtin";
import { themeToCss } from "../src/lib/theme/css";

/**
 * Compile the built-in palettes into one static stylesheet. Built-ins then
 * switch by flipping `data-theme` against the app's normal CSS bundle, exactly
 * like the theme files that used to be imported by hand. User themes still get
 * generated CSS at runtime, appended to a single style element.
 */
const header = `/*
 * Generated from src/lib/theme/builtin.ts.
 * Run \`bun run generate:themes\` after changing a built-in palette.
 */
`;

const css = [header, ...BUILTIN_THEMES.map(themeToCss)].join("\n") + "\n";
const out = join(process.cwd(), "src/styles/themes.generated.css");

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, css, "utf8");
console.log(`wrote ${out} (${BUILTIN_THEMES.length} themes, ${css.length} bytes)`);

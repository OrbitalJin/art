import { useEffect, useRef } from "react";
import type React from "react";
import { useMediaQuery } from "@/hooks/use-media-query";
import { useAppearanceStore } from "@/lib/store/use-appearance-store";
import { cn } from "@/lib/utils";

export type ThinkingMarkVariant = "relay" | "morph" | "orbit" | "trace";

type Point = readonly [number, number];
type MarkPainter = (t: number, live: boolean) => void;
type MarkSetup = (svg: SVGSVGElement) => MarkPainter | null;

interface MarkState {
  live: boolean;
  reducedMotion: boolean;
}

const setLine = (line: SVGLineElement, a: Point, b: Point) => {
  line.setAttribute("x1", a[0].toFixed(2));
  line.setAttribute("y1", a[1].toFixed(2));
  line.setAttribute("x2", b[0].toFixed(2));
  line.setAttribute("y2", b[1].toFixed(2));
};

const setCircle = (circle: SVGCircleElement, p: Point) => {
  circle.setAttribute("cx", p[0].toFixed(2));
  circle.setAttribute("cy", p[1].toFixed(2));
};

const smooth = (p: number) => p * p * (3 - 2 * p);

function useMarkAnimation(
  setup: MarkSetup,
  live: boolean,
  reducedMotion: boolean,
  stillT: number,
) {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const paint = setup(svg);
    if (!paint) return;

    if (!live) {
      paint(0, false);
      return;
    }
    if (reducedMotion) {
      paint(stillT, true);
      return;
    }

    let raf = 0;
    let start: number | null = null;
    const loop = (now: number) => {
      if (start === null) start = now;
      paint((now - start) / 1000 + stillT, true);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [setup, live, reducedMotion, stillT]);

  return svgRef;
}

/* ------------------------------------------------------------------ */
/* Star Relay — 4 drifting stars, a bright link drawn star to star     */
/* ------------------------------------------------------------------ */

const RELAY_BASE: readonly Point[] = [
  [12, 3.8],
  [19.4, 9.8],
  [13.2, 19.4],
  [4.8, 10.8],
];
const RELAY_EDGES: readonly (readonly [number, number])[] = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 0],
];

const setupRelay: MarkSetup = (svg) => {
  const edges = Array.from(svg.querySelectorAll<SVGLineElement>("[data-edge]"));
  const active = svg.querySelector<SVGLineElement>("[data-active]");
  const nodes = Array.from(svg.querySelectorAll<SVGCircleElement>("[data-node]"));
  const signal = svg.querySelector<SVGCircleElement>("[data-signal]");
  if (edges.length !== 4 || nodes.length !== 4 || !active || !signal) {
    return null;
  }

  return (t, live) => {
    const pos: Point[] = RELAY_BASE.map((b, i) => {
      if (!live) return b;
      const speed = 1.35 + i * 0.22;
      const amp = 1.45 + (i % 2) * 0.25;
      return [
        b[0] + Math.sin(t * speed + i * 1.8) * amp,
        b[1] + Math.cos(t * speed * 0.82 + i * 2.3) * amp,
      ];
    });

    for (let i = 0; i < 4; i++) {
      const edge = edges[i];
      setLine(edge, pos[i], pos[(i + 1) % 4]);
      edge.style.opacity = live ? "0.3" : "0.55";
    }

    for (let i = 0; i < 4; i++) {
      const node = nodes[i];
      setCircle(node, pos[i]);
      node.style.opacity = live
        ? (0.8 + 0.2 * Math.sin(t * 4 - i * 1.4)).toFixed(3)
        : "1";
    }

    if (!live) {
      active.style.opacity = "0";
      signal.style.opacity = "0";
      return;
    }

    const segF = ((((t / 1.5) % 1) + 1) % 1) * 4;
    const seg = Math.floor(segF) % 4;
    const p = segF - Math.floor(segF);
    const e = smooth(p);
    const a = pos[seg];
    const b = pos[(seg + 1) % 4];
    const tip: Point = [
      a[0] + (b[0] - a[0]) * e,
      a[1] + (b[1] - a[1]) * e,
    ];
    setLine(active, a, tip);
    active.style.opacity = "1";
    setCircle(signal, tip);
    signal.style.opacity = "1";
  };
};

const RelayMark: React.FC<MarkState> = ({ live, reducedMotion }) => {
  const svgRef = useMarkAnimation(setupRelay, live, reducedMotion, 0.55);
  return (
    <svg
      ref={svgRef}
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="size-full overflow-visible"
    >
      {RELAY_EDGES.map(([a, b], i) => (
        <line
          key={i}
          data-edge
          x1={RELAY_BASE[a][0]}
          y1={RELAY_BASE[a][1]}
          x2={RELAY_BASE[b][0]}
          y2={RELAY_BASE[b][1]}
          stroke="currentColor"
          strokeWidth={1.15}
          strokeLinecap="round"
          opacity={0.55}
        />
      ))}
      <line
        data-active
        x1="0"
        y1="0"
        x2="0"
        y2="0"
        stroke="currentColor"
        strokeWidth={1.75}
        strokeLinecap="round"
        opacity={0}
      />
      {RELAY_BASE.map(([x, y], i) => (
        <circle
          key={i}
          data-node
          cx={x}
          cy={y}
          r={1.45}
          fill="currentColor"
        />
      ))}
      <circle data-signal cx="0" cy="0" r={1.95} fill="currentColor" opacity={0} />
    </svg>
  );
};

/* ------------------------------------------------------------------ */
/* Sky Morph — 4 stars gliding kite → W → Z                            */
/* ------------------------------------------------------------------ */

interface MorphShape {
  pts: readonly Point[];
  closed: number;
}

const MORPH_SHAPES: readonly MorphShape[] = [
  {
    pts: [
      [12, 3.4],
      [19, 9.8],
      [12, 20.2],
      [5.2, 10.8],
    ],
    closed: 1,
  },
  {
    pts: [
      [4.4, 6.6],
      [9.4, 16.2],
      [14.6, 5.8],
      [19.6, 15.4],
    ],
    closed: 0,
  },
  {
    pts: [
      [5.2, 5.4],
      [19.2, 5.4],
      [5.2, 18.8],
      [19.2, 18.8],
    ],
    closed: 0,
  },
];

const setupMorph: MarkSetup = (svg) => {
  const chain = Array.from(svg.querySelectorAll<SVGLineElement>("[data-chain]"));
  const closing = svg.querySelector<SVGLineElement>("[data-closing]");
  const nodes = Array.from(svg.querySelectorAll<SVGCircleElement>("[data-node]"));
  if (chain.length !== 3 || nodes.length !== 4 || !closing) return null;

  return (t, live) => {
    let pts: readonly Point[];
    let closeA: number;
    if (!live) {
      pts = MORPH_SHAPES[2].pts;
      closeA = 0;
    } else {
      const c = (t / 1.3) % 3;
      const idx = Math.floor(c);
      const f = c - idx;
      const next = (idx + 1) % 3;
      const e = f <= 0.44 ? 0 : smooth((f - 0.44) / 0.56);
      const a = MORPH_SHAPES[idx];
      const b = MORPH_SHAPES[next];
      pts = a.pts.map((p, i): Point => [
        p[0] + (b.pts[i][0] - p[0]) * e,
        p[1] + (b.pts[i][1] - p[1]) * e,
      ]);
      closeA = a.closed + (b.closed - a.closed) * e;
    }

    for (let i = 0; i < 3; i++) {
      const line = chain[i];
      setLine(line, pts[i], pts[i + 1]);
      line.style.opacity = live
        ? (0.38 + 0.2 * Math.sin(t * 3.2 - i * 1.3)).toFixed(3)
        : "0.55";
    }

    setLine(closing, pts[3], pts[0]);
    closing.style.opacity = (live ? 0.52 * closeA : closeA).toFixed(3);

    for (let i = 0; i < 4; i++) {
      const node = nodes[i];
      setCircle(node, pts[i]);
      node.style.opacity = live
        ? (0.78 + 0.22 * Math.sin(t * 4.4 - i * 1.5)).toFixed(3)
        : "1";
    }
  };
};

const MorphMark: React.FC<MarkState> = ({ live, reducedMotion }) => {
  const svgRef = useMarkAnimation(setupMorph, live, reducedMotion, 0.55);
  const still = MORPH_SHAPES[2].pts;
  return (
    <svg
      ref={svgRef}
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="size-full overflow-visible"
    >
      {[0, 1, 2].map((i) => (
        <line
          key={i}
          data-chain
          x1={still[i][0]}
          y1={still[i][1]}
          x2={still[i + 1][0]}
          y2={still[i + 1][1]}
          stroke="currentColor"
          strokeWidth={1.15}
          strokeLinecap="round"
          opacity={0.55}
        />
      ))}
      <line
        data-closing
        x1={still[3][0]}
        y1={still[3][1]}
        x2={still[0][0]}
        y2={still[0][1]}
        stroke="currentColor"
        strokeWidth={1.15}
        strokeLinecap="round"
        opacity={0}
      />
      {still.map(([x, y], i) => (
        <circle
          key={i}
          data-node
          cx={x}
          cy={y}
          r={1.55}
          fill="currentColor"
        />
      ))}
    </svg>
  );
};

/* ------------------------------------------------------------------ */
/* Orbit Triangle — 3 stars circling a tilted ellipse around a hub     */
/* ------------------------------------------------------------------ */

const ORBIT_TILT = -0.38;
const ORBIT_RX = 8.0;
const ORBIT_RY = 5.3;
const ORBIT_COS = Math.cos(ORBIT_TILT);
const ORBIT_SIN = Math.sin(ORBIT_TILT);

const orbitPoint = (angle: number, radius = 1): Point => {
  const ex = Math.cos(angle) * ORBIT_RX * radius;
  const ey = Math.sin(angle) * ORBIT_RY * radius;
  return [12 + ex * ORBIT_COS - ey * ORBIT_SIN, 12 + ex * ORBIT_SIN + ey * ORBIT_COS];
};

const ORBIT_DONE: readonly Point[] = [0, 1, 2].map((i) =>
  orbitPoint(-Math.PI / 2 + (i * Math.PI * 2) / 3),
);

const setupOrbit: MarkSetup = (svg) => {
  const edges = Array.from(svg.querySelectorAll<SVGLineElement>("[data-edge]"));
  const hub = svg.querySelector<SVGCircleElement>("[data-hub]");
  const nodes = Array.from(svg.querySelectorAll<SVGCircleElement>("[data-node]"));
  if (edges.length !== 3 || nodes.length !== 3 || !hub) return null;

  return (t, live) => {
    const pts: Point[] = [0, 1, 2].map((i) => {
      if (!live) return ORBIT_DONE[i];
      const ang = t * 1.9 + (i * Math.PI * 2) / 3;
      const rad = 1 + 0.06 * Math.sin(t * 2.8 + i * 2.1);
      return orbitPoint(ang, rad);
    });

    for (let i = 0; i < 3; i++) {
      const edge = edges[i];
      setLine(edge, pts[i], pts[(i + 1) % 3]);
      edge.style.opacity = live
        ? (
            0.3 +
            0.55 * Math.pow(0.5 + 0.5 * Math.sin(t * 5 - i * 2.1), 2)
          ).toFixed(3)
        : "0.55";
    }

    for (let i = 0; i < 3; i++) {
      const node = nodes[i];
      setCircle(node, pts[i]);
      node.style.opacity = live
        ? (0.78 + 0.22 * Math.sin(t * 4.2 - i * 2.1)).toFixed(3)
        : "1";
    }

    hub.style.opacity = live
      ? (0.35 + 0.35 * (0.5 + 0.5 * Math.sin(t * 3.4))).toFixed(3)
      : "0.5";
  };
};

const OrbitMark: React.FC<MarkState> = ({ live, reducedMotion }) => {
  const svgRef = useMarkAnimation(setupOrbit, live, reducedMotion, 0.5);
  return (
    <svg
      ref={svgRef}
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="size-full overflow-visible"
    >
      {[0, 1, 2].map((i) => (
        <line
          key={i}
          data-edge
          x1={ORBIT_DONE[i][0]}
          y1={ORBIT_DONE[i][1]}
          x2={ORBIT_DONE[(i + 1) % 3][0]}
          y2={ORBIT_DONE[(i + 1) % 3][1]}
          stroke="currentColor"
          strokeWidth={1.15}
          strokeLinecap="round"
          opacity={0.55}
        />
      ))}
      <circle
        data-hub
        cx={12}
        cy={12}
        r={1.15}
        fill="currentColor"
        opacity={0.5}
      />
      {ORBIT_DONE.map(([x, y], i) => (
        <circle
          key={i}
          data-node
          cx={x}
          cy={y}
          r={1.55}
          fill="currentColor"
        />
      ))}
    </svg>
  );
};

/* ------------------------------------------------------------------ */
/* Line Trace — a pen draws a zigzag link by link, then fades          */
/* ------------------------------------------------------------------ */

const TRACE_POINTS: readonly Point[] = [
  [4.4, 16.4],
  [9.2, 5.2],
  [14.8, 15.6],
  [19.6, 7.2],
];
const TRACE_LENGTHS: number[] = [];
let TRACE_TOTAL = 0;
for (let i = 0; i < 3; i++) {
  const dx = TRACE_POINTS[i + 1][0] - TRACE_POINTS[i][0];
  const dy = TRACE_POINTS[i + 1][1] - TRACE_POINTS[i][1];
  const len = Math.sqrt(dx * dx + dy * dy);
  TRACE_LENGTHS.push(len);
  TRACE_TOTAL += len;
}
const TRACE_STOPS = [
  0,
  TRACE_LENGTHS[0],
  TRACE_LENGTHS[0] + TRACE_LENGTHS[1],
  TRACE_TOTAL,
];

const tracePointAt = (d: number) => {
  const dd = Math.max(0, Math.min(TRACE_TOTAL, d));
  for (let i = 0; i < 3; i++) {
    if (dd <= TRACE_STOPS[i + 1] || i === 2) {
      const f = TRACE_LENGTHS[i] ? (dd - TRACE_STOPS[i]) / TRACE_LENGTHS[i] : 0;
      const a = TRACE_POINTS[i];
      const b = TRACE_POINTS[i + 1];
      return {
        point: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f] as Point,
        edge: i,
        fraction: f,
      };
    }
  }
  return { point: TRACE_POINTS[3], edge: 2, fraction: 1 };
};

const setupTrace: MarkSetup = (svg) => {
  const lines = Array.from(svg.querySelectorAll<SVGLineElement>("[data-edge]"));
  const pen = svg.querySelector<SVGCircleElement>("[data-pen]");
  const nodes = Array.from(svg.querySelectorAll<SVGCircleElement>("[data-node]"));
  if (lines.length !== 3 || nodes.length !== 4 || !pen) return null;

  return (t, live) => {
    let drawP = 1;
    let fade = 1;
    let showPen = false;

    if (live) {
      const period = 2.35;
      const drawTime = 1.7;
      const c = t % period;
      if (c < drawTime) {
        drawP = c / drawTime;
        showPen = true;
      } else {
        fade = 1 - (c - drawTime) / (period - drawTime);
      }
    }

    const penD = drawP * TRACE_TOTAL;
    const cur = tracePointAt(penD);

    for (let i = 0; i < 3; i++) {
      const a = TRACE_POINTS[i];
      const b = TRACE_POINTS[i + 1];
      const f = i < cur.edge ? 1 : i === cur.edge ? cur.fraction : 0;
      const end: Point = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
      const line = lines[i];
      setLine(line, a, end);
      line.style.opacity =
        f > 0 ? (live ? 0.68 * fade : 0.55).toFixed(3) : "0";
    }

    for (let i = 0; i < 4; i++) {
      const node = nodes[i];
      setCircle(node, TRACE_POINTS[i]);
      if (!live) {
        node.style.opacity = "1";
        node.setAttribute("r", "1.55");
        continue;
      }
      const lit = penD >= TRACE_STOPS[i] - 0.2;
      const tail = showPen ? 1 : fade;
      node.style.opacity = (0.32 + 0.68 * (lit ? tail : 0)).toFixed(3);
      const pop = showPen
        ? Math.max(0, 1 - Math.abs(penD - TRACE_STOPS[i]) / 2.4)
        : 0;
      node.setAttribute("r", (1.45 + 0.55 * pop).toFixed(2));
    }

    setCircle(pen, cur.point);
    pen.style.opacity = showPen ? "1" : "0";
  };
};

const TraceMark: React.FC<MarkState> = ({ live, reducedMotion }) => {
  const svgRef = useMarkAnimation(setupTrace, live, reducedMotion, 0.72);
  return (
    <svg
      ref={svgRef}
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="size-full overflow-visible"
    >
      {[0, 1, 2].map((i) => (
        <line
          key={i}
          data-edge
          x1={TRACE_POINTS[i][0]}
          y1={TRACE_POINTS[i][1]}
          x2={TRACE_POINTS[i + 1][0]}
          y2={TRACE_POINTS[i + 1][1]}
          stroke="currentColor"
          strokeWidth={1.2}
          strokeLinecap="round"
          opacity={0.55}
        />
      ))}
      <circle data-pen cx="0" cy="0" r={2.05} fill="currentColor" opacity={0} />
      {TRACE_POINTS.map(([x, y], i) => (
        <circle
          key={i}
          data-node
          cx={x}
          cy={y}
          r={1.55}
          fill="currentColor"
        />
      ))}
    </svg>
  );
};

/* ------------------------------------------------------------------ */
/* Public mark                                                         */
/* ------------------------------------------------------------------ */

const MARK_COMPONENTS: Record<ThinkingMarkVariant, React.FC<MarkState>> = {
  relay: RelayMark,
  morph: MorphMark,
  orbit: OrbitMark,
  trace: TraceMark,
};

interface ThinkingMarkProps {
  variant: ThinkingMarkVariant;
  live: boolean;
}

export const ThinkingMark: React.FC<ThinkingMarkProps> = ({ variant, live }) => {
  const settingReducedMotion = useAppearanceStore(
    (state) => state.reducedMotion,
  );
  const systemReducedMotion = useMediaQuery(
    "(prefers-reduced-motion: reduce)",
  );
  const reducedMotion = settingReducedMotion || systemReducedMotion;
  const Mark = MARK_COMPONENTS[variant];

  return (
    <span
      aria-hidden="true"
      data-slot="thinking-mark"
      data-variant={variant}
      data-live={live ? "true" : "false"}
      className={cn(
        "flex size-[1.4em] shrink-0 items-center justify-center",
        live ? "text-primary" : "text-content-tertiary",
      )}
    >
      <Mark live={live} reducedMotion={reducedMotion} />
    </span>
  );
};

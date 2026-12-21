/**
 * Drawing kit for the meme templates (own art in the Koshertrivia style: thick dark outlines, flat colours).
 * Everything is plain SVG so a template can also be painted onto a canvas for "save picture".
 */
import type { ReactNode } from "react";

export const INK = "#2c2a35";
export const PAPER = "#f6f1ea";
export const C = {
  green: "#a3d36f",
  blue: "#8cc3f0",
  purple: "#c3a5f5",
  pink: "#f0a0c0",
  orange: "#f3b46b",
  yellow: "#f2d16f",
  teal: "#7fd3c4",
  red: "#e05a4f",
  grey: "#c9c4bd",
  sky: "#cfe8f7",
  white: "#ffffff",
};
export const SKIN = ["#f5d0a9", "#d9a273", "#a8714a", "#f1c18f", "#7a4b2e"];
const SW = 5;

export type Mood = "happy" | "sad" | "shock" | "sweat" | "smug" | "cry" | "angry" | "sleep" | "think" | "grin" | "meh" | "love" | "awake";
export type Pose = "idle" | "point-r" | "point-l" | "hand-up" | "arms-up" | "think" | "hold" | "shrug" | "wave";

/** A face (head only), centred at x/y with radius r. */
export function Face({ x, y, r = 40, mood = "happy", skin = SKIN[0], hair = INK, hairStyle = 0 }: { x: number; y: number; r?: number; mood?: Mood; skin?: string; hair?: string; hairStyle?: number }) {
  const e = r * 0.32; // eye offset
  const ey = y - r * 0.08;
  const eye = (dx: number) => {
    const ex = x + dx;
    switch (mood) {
      case "sleep":
        return <path key={dx} d={`M${ex - 7} ${ey} q7 6 14 0`} stroke={INK} strokeWidth={4} fill="none" strokeLinecap="round" />;
      case "smug":
        return <path key={dx} d={`M${ex - 8} ${ey + 1} h16`} stroke={INK} strokeWidth={5} strokeLinecap="round" />;
      case "happy":
      case "grin":
        return <path key={dx} d={`M${ex - 7} ${ey + 3} q7 -9 14 0`} stroke={INK} strokeWidth={4.5} fill="none" strokeLinecap="round" />;
      case "love":
        return <path key={dx} d={`M${ex} ${ey + 7} l-8 -8 a4.5 4.5 0 0 1 8 -5 a4.5 4.5 0 0 1 8 5 z`} fill={C.red} stroke={INK} strokeWidth={2.5} />;
      case "angry":
        return (
          <g key={dx}>
            <circle cx={ex} cy={ey + 2} r={4.5} fill={INK} />
            <path d={dx < 0 ? `M${ex - 10} ${ey - 10} l16 6` : `M${ex + 10} ${ey - 10} l-16 6`} stroke={INK} strokeWidth={4.5} strokeLinecap="round" />
          </g>
        );
      case "shock":
      case "awake":
        return (
          <g key={dx}>
            <circle cx={ex} cy={ey} r={mood === "awake" ? 10 : 8} fill="#fff" stroke={INK} strokeWidth={3} />
            <circle cx={ex} cy={ey} r={3.2} fill={INK} />
          </g>
        );
      default:
        return <circle key={dx} cx={ex} cy={ey} r={4.5} fill={INK} />;
    }
  };
  const my = y + r * 0.38;
  const mouth = (() => {
    switch (mood) {
      case "happy":
      case "love":
        return <path d={`M${x - r * 0.3} ${my - 4} q${r * 0.3} ${r * 0.32} ${r * 0.6} 0`} stroke={INK} strokeWidth={4.5} fill="none" strokeLinecap="round" />;
      case "grin":
        return <path d={`M${x - r * 0.38} ${my - 6} q${r * 0.38} ${r * 0.5} ${r * 0.76} 0 z`} fill="#fff" stroke={INK} strokeWidth={4} strokeLinejoin="round" />;
      case "sad":
      case "cry":
        return <path d={`M${x - r * 0.25} ${my + 4} q${r * 0.25} ${-r * 0.24} ${r * 0.5} 0`} stroke={INK} strokeWidth={4.5} fill="none" strokeLinecap="round" />;
      case "shock":
        return <ellipse cx={x} cy={my} rx={r * 0.14} ry={r * 0.2} fill={INK} />;
      case "smug":
        return <path d={`M${x - r * 0.25} ${my} q${r * 0.3} ${r * 0.1} ${r * 0.5} -${r * 0.12}`} stroke={INK} strokeWidth={4.5} fill="none" strokeLinecap="round" />;
      case "angry":
        return <path d={`M${x - r * 0.25} ${my + 2} h${r * 0.5}`} stroke={INK} strokeWidth={5} strokeLinecap="round" />;
      case "sleep":
        return <ellipse cx={x} cy={my} rx={r * 0.08} ry={r * 0.08} fill={INK} />;
      case "think":
        return <path d={`M${x - r * 0.15} ${my} h${r * 0.3}`} stroke={INK} strokeWidth={4.5} strokeLinecap="round" />;
      case "sweat":
      case "awake":
        return <path d={`M${x - r * 0.28} ${my + 2} q${r * 0.14} -${r * 0.12} ${r * 0.28} 0 t${r * 0.28} 0`} stroke={INK} strokeWidth={4} fill="none" strokeLinecap="round" />;
      default:
        return <path d={`M${x - r * 0.2} ${my} h${r * 0.4}`} stroke={INK} strokeWidth={4.5} strokeLinecap="round" />;
    }
  })();
  const hairPath =
    hairStyle === 1
      ? // bun
        <g>
          <circle cx={x} cy={y - r * 1.05} r={r * 0.32} fill={hair} stroke={INK} strokeWidth={SW} />
          <path d={`M${x - r} ${y - r * 0.1} a${r} ${r} 0 0 1 ${2 * r} 0 q-${r} -${r * 0.55} -${2 * r} 0z`} fill={hair} stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
        </g>
      : hairStyle === 2
        ? // long hair behind
          <path d={`M${x - r * 1.08} ${y + r * 0.9} v-${r * 0.9} a${r * 1.08} ${r * 1.08} 0 0 1 ${2.16 * r} 0 v${r * 0.9} z`} fill={hair} stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
        : hairStyle === 3
          ? null // bald
          : <path d={`M${x - r * 0.98} ${y - r * 0.15} a${r} ${r} 0 0 1 ${1.96 * r} 0 q-${r * 0.6} -${r * 0.45} -${1.1 * r} -${r * 0.2} q-${r * 0.4} ${r * 0.25} -${r * 0.86} ${r * 0.2}z`} fill={hair} stroke={INK} strokeWidth={SW} strokeLinejoin="round" />;
  return (
    <g>
      {hairStyle === 2 && hairPath}
      <circle cx={x} cy={y} r={r} fill={skin} stroke={INK} strokeWidth={SW} />
      {hairStyle !== 2 && hairPath}
      {[-e, e].map(eye)}
      {(mood === "sweat" || mood === "shock") && <path d={`M${x + r * 0.78} ${y - r * 0.5} q-7 12 0 16 q7 -4 0 -16z`} fill="#7fc4ff" stroke={INK} strokeWidth={2.5} />}
      {mood === "cry" && (
        <>
          <path d={`M${x - e} ${ey + 6} q-4 14 0 22`} stroke="#7fc4ff" strokeWidth={5} fill="none" strokeLinecap="round" />
          <path d={`M${x + e} ${ey + 6} q4 14 0 22`} stroke="#7fc4ff" strokeWidth={5} fill="none" strokeLinecap="round" />
        </>
      )}
      {(mood === "happy" || mood === "love" || mood === "grin") && (
        <>
          <circle cx={x - r * 0.55} cy={y + r * 0.2} r={r * 0.12} fill="#f28b8b" opacity={0.55} />
          <circle cx={x + r * 0.55} cy={y + r * 0.2} r={r * 0.12} fill="#f28b8b" opacity={0.55} />
        </>
      )}
      {mouth}
    </g>
  );
}

/** A whole person: head on a rounded body, arms by pose. x/y is the head centre, s scales everything. */
export function Person({ x, y, s = 1, mood = "happy", pose = "idle", shirt = C.blue, skin = SKIN[0], hair = INK, hairStyle = 0 }: { x: number; y: number; s?: number; mood?: Mood; pose?: Pose; shirt?: string; skin?: string; hair?: string; hairStyle?: number }) {
  const r = 40;
  const arm = (d: string, key: string) => <path key={key} d={d} stroke={INK} strokeWidth={SW * 3.2} strokeLinecap="round" fill="none" />;
  const armFill = (d: string, key: string) => <path key={key + "f"} d={d} stroke={shirt} strokeWidth={SW * 1.6} strokeLinecap="round" fill="none" />;
  const hand = (hx: number, hy: number, key: string) => <circle key={key + "h"} cx={hx} cy={hy} r={9} fill={skin} stroke={INK} strokeWidth={4} />;
  // shoulder points relative to (0,0) = head centre
  const L = [-38, 70];
  const R = [38, 70];
  const arms: [string, number, number][] = (() => {
    switch (pose) {
      case "point-r":
        return [[`M${L[0]} ${L[1]} q-20 40 -8 70`, -8, 140], [`M${R[0]} ${R[1]} q40 -10 78 -22`, 116, 48]];
      case "point-l":
        return [[`M${L[0]} ${L[1]} q-40 -10 -78 -22`, -116, 48], [`M${R[0]} ${R[1]} q20 40 8 70`, 8, 140]];
      case "hand-up":
        return [[`M${L[0]} ${L[1]} q-20 40 -8 70`, -8, 140], [`M${R[0]} ${R[1]} q30 -30 34 -64`, 72, 6]];
      case "arms-up":
        return [[`M${L[0]} ${L[1]} q-30 -30 -40 -70`, -78, 0], [`M${R[0]} ${R[1]} q30 -30 40 -70`, 78, 0]];
      case "think":
        return [[`M${L[0]} ${L[1]} q-20 40 -8 70`, -8, 140], [`M${R[0]} ${R[1]} q20 30 -14 -8`, 24, 62]];
      case "hold":
        return [[`M${L[0]} ${L[1]} q-24 10 -40 -20`, -78, 50], [`M${R[0]} ${R[1]} q24 10 40 -20`, 78, 50]];
      case "shrug":
        return [[`M${L[0]} ${L[1]} q-40 20 -60 -10`, -98, 80], [`M${R[0]} ${R[1]} q40 20 60 -10`, 98, 80]];
      case "wave":
        return [[`M${L[0]} ${L[1]} q-20 40 -8 70`, -8, 140], [`M${R[0]} ${R[1]} q40 -20 44 -70`, 82, 0]];
      default:
        return [[`M${L[0]} ${L[1]} q-24 40 -16 72`, -16, 142], [`M${R[0]} ${R[1]} q24 40 16 72`, 16, 142]];
    }
  })();
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-52 200 v-92 a52 52 0 0 1 104 0 v92 z" fill={shirt} stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
      {arms.map(([d], i) => arm(d, "a" + i))}
      {arms.map(([d], i) => armFill(d, "a" + i))}
      {arms.map(([, hx, hy], i) => hand(hx, hy, "a" + i))}
      <Face x={0} y={0} r={r} mood={mood} skin={skin} hair={hair} hairStyle={hairStyle} />
    </g>
  );
}

export function Frame({ w, h, fill = PAPER, children }: { w: number; h: number; fill?: string; children?: ReactNode }) {
  return (
    <>
      <rect x={0} y={0} width={w} height={h} fill={fill} />
      {children}
    </>
  );
}

export function Box({ x, y, w, h, fill = "#fff", r = 14, sw = SW }: { x: number; y: number; w: number; h: number; fill?: string; r?: number; sw?: number }) {
  return <rect x={x} y={y} width={w} height={h} rx={r} fill={fill} stroke={INK} strokeWidth={sw} />;
}

export function Bubble({ x, y, w, h, tail = "bl", fill = "#fff" }: { x: number; y: number; w: number; h: number; tail?: "bl" | "br" | "tl" | "tr" | "none"; fill?: string }) {
  const t =
    tail === "bl" ? `M${x + 30} ${y + h - 2} l-10 26 l34 -26` : tail === "br" ? `M${x + w - 30} ${y + h - 2} l10 26 l-34 -26` : tail === "tl" ? `M${x + 30} ${y + 2} l-10 -26 l34 26` : tail === "tr" ? `M${x + w - 30} ${y + 2} l10 -26 l-34 26` : "";
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={22} fill={fill} stroke={INK} strokeWidth={SW} />
      {/* open path: its fill hides the box edge under the tail, its stroke draws only the two sides */}
      {t && <path d={t} fill={fill} stroke={INK} strokeWidth={SW} strokeLinejoin="round" />}
    </g>
  );
}

export function Label({ x, y, text, size = 22, fill = INK, anchor = "middle", weight = 700 }: { x: number; y: number; text: string; size?: number; fill?: string; anchor?: "start" | "middle" | "end"; weight?: number }) {
  return (
    <text x={x} y={y} fontSize={size} fontWeight={weight} fill={fill} textAnchor={anchor} fontFamily="Fredoka, Nunito, Arial, sans-serif">
      {text}
    </text>
  );
}

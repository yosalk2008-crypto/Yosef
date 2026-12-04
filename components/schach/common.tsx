"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Position, type Status } from "@/lib/schach/engine";
import { Piece } from "./Pieces";
import { useT } from "@/lib/i18n";
import { getName } from "@/lib/leaderboard";

export type Game = { pos: Position; sans: string[]; caps: number[]; status: Status; ok: number };

/** Plays the UCI moves from the start; stops at the first illegal one (ok = how many were legal). */
export function replay(moves: string[]): Game {
  const pos = new Position();
  const sans: string[] = [];
  const caps: number[] = [];
  let ok = 0;
  for (const u of moves) {
    const legal = pos.legal();
    const m = legal.length ? pos.findUci(u) : 0;
    if (!m) break;
    const info = pos.info(m, legal);
    sans.push(info.san);
    if (info.captured) caps.push(info.captured);
    pos.make(m);
    ok++;
  }
  return { pos, sans, caps, status: pos.status(), ok };
}
export const useGame = (moves: string[]) => useMemo(() => replay(moves), [moves]);

export type End = { res: "1-0" | "0-1" | "1/2-1/2"; why: Why };
export type Why = "mate" | "stalemate" | "fifty" | "repetition" | "material" | "resign" | "time" | "agreed" | "abandon";

export function whyText(w: Why, t: (de: string, en: string) => string) {
  switch (w) {
    case "mate": return t("Schachmatt", "Checkmate");
    case "stalemate": return t("Patt", "Stalemate");
    case "fifty": return t("50-Züge-Regel", "50-move rule");
    case "repetition": return t("Dreifache Wiederholung", "Threefold repetition");
    case "material": return t("Zu wenig Material zum Mattsetzen", "Insufficient material");
    case "resign": return t("Aufgabe", "Resignation");
    case "time": return t("Zeit abgelaufen", "Time out");
    case "agreed": return t("Remis vereinbart", "Draw agreed");
    default: return t("Partie verlassen", "Game abandoned");
  }
}

// ---------- sound (follows the site’s sound switch) ----------
const soundOn = () => {
  try {
    return localStorage.getItem("kt-sound") !== "0";
  } catch {
    return true;
  }
};
function tone(freq: number, dur: number, vol: number, type: OscillatorType = "triangle", delay = 0) {
  try {
    const w = window as unknown as { __ktac?: AudioContext; webkitAudioContext?: typeof AudioContext };
    const C = window.AudioContext || w.webkitAudioContext;
    if (!C) return;
    const c = (w.__ktac ||= new C());
    if (c.state === "suspended") void c.resume();
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.value = freq;
    const t0 = c.currentTime + delay;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(c.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  } catch {}
}
export function playSound(kind: "move" | "capture" | "check" | "end") {
  if (!soundOn()) return;
  if (kind === "move") tone(330, 0.07, 0.16, "sine");
  else if (kind === "capture") { tone(220, 0.09, 0.2, "triangle"); tone(150, 0.08, 0.12, "sine", 0.03); }
  else if (kind === "check") { tone(660, 0.09, 0.12); tone(880, 0.12, 0.12, "triangle", 0.09); }
  else { tone(523, 0.15, 0.12); tone(659, 0.15, 0.12, "triangle", 0.12); tone(784, 0.3, 0.12, "triangle", 0.24); }
}
/** Plays the right sound whenever a move was added. */
export function useMoveSound(g: Game, n: number) {
  const prev = useRef(n);
  useEffect(() => {
    if (n === prev.current + 1) {
      const san = g.sans[n - 1] ?? "";
      if (g.status.over) playSound("end");
      else if (san.includes("+")) playSound("check");
      else if (san.includes("x")) playSound("capture");
      else playSound("move");
    }
    prev.current = n;
  }, [n, g]);
}

// ---------- outcome animation (public/fx/outcome.js) ----------
export function showOutcome(o: { win: boolean; title: string; sub: string }) {
  const w = window as unknown as { ktOutcome?: (o: object) => void };
  const go = () => w.ktOutcome?.(o);
  if (w.ktOutcome) setTimeout(go, 700);
  else {
    const s = document.createElement("script");
    s.src = "/fx/outcome.js?v=1";
    s.onload = () => setTimeout(go, 500);
    document.head.appendChild(s);
  }
}

// ---------- captured pieces ----------
const VAL = [0, 1, 3, 3, 5, 9, 0];
/** Pieces `color` has taken, and how far ahead in material it is. */
export function captured(caps: number[], color: "w" | "b") {
  const took = caps.filter((p) => (color === "w" ? p > 8 : p < 8)).sort((a, b) => (a & 7) - (b & 7));
  const lost = caps.filter((p) => (color === "w" ? p < 8 : p > 8));
  const diff = took.reduce((s, p) => s + VAL[p & 7], 0) - lost.reduce((s, p) => s + VAL[p & 7], 0);
  return { took, diff };
}

export function PlayerBar({
  name,
  sub,
  color,
  caps,
  active,
  clock,
  low,
  badge,
}: {
  name: string;
  sub?: string;
  color: "w" | "b";
  caps: number[];
  active: boolean;
  clock?: string;
  low?: boolean;
  badge?: React.ReactNode;
}) {
  const { took, diff } = captured(caps, color);
  return (
    <div className="flex items-center gap-3 py-2">
      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${active ? "ring-[3px] ring-brand" : ""}`} style={{ background: color === "w" ? "#7ca3d8" : "#eef3fb", boxShadow: "0 3px 0 var(--color-edge)" }}>
        <Piece p={color === "w" ? 6 : 14} className="h-8 w-8" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="truncate font-display text-lg font-semibold leading-tight">{name}</span>
          {badge}
        </span>
        <span className="flex h-5 items-center">
          {took.map((p, i) => (
            <Piece key={i} p={p} className="-mr-1.5 h-5 w-5" />
          ))}
          {diff > 0 && <span className="ml-2 text-sm font-bold text-muted">+{diff}</span>}
          {!took.length && sub && <span className="truncate text-sm font-semibold text-muted">{sub}</span>}
        </span>
      </span>
      {clock !== undefined && (
        <span
          className={`shrink-0 rounded-xl px-3 py-1.5 font-display text-2xl font-semibold tabular-nums ${active ? (low ? "bg-bad text-white" : "bg-ink text-white") : "bg-white text-ink"}`}
          style={{ boxShadow: "0 3px 0 var(--color-edge)" }}
        >
          {clock}
        </span>
      )}
    </div>
  );
}

export function fmtClock(ms: number) {
  ms = Math.max(0, ms);
  const s = Math.ceil(ms / 1000);
  if (ms < 10000) return `0:${(ms / 1000).toFixed(1).padStart(4, "0")}`;
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function MoveList({ sans, className = "" }: { sans: string[]; className?: string }) {
  const t = useT();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [sans.length]);
  const rows: [string, string | undefined][] = [];
  for (let i = 0; i < sans.length; i += 2) rows.push([sans[i], sans[i + 1]]);
  return (
    <div ref={ref} className={`overflow-y-auto rounded-2xl bg-paper p-2 ${className}`}>
      {!rows.length ? (
        <p className="px-2 py-1 text-[15px] text-muted">{t("Noch keine Züge.", "No moves yet.")}</p>
      ) : (
        <ol className="grid grid-cols-[2.2rem_1fr_1fr] gap-y-0.5 text-[15px] font-semibold">
          {rows.map(([a, b], i) => (
            <li key={i} className="contents">
              <span className="px-1 py-0.5 text-muted">{i + 1}.</span>
              <span className={`rounded-md px-1.5 py-0.5 ${i * 2 === sans.length - 1 ? "bg-warn/40" : ""}`}><San s={a} /></span>
              <span className={`rounded-md px-1.5 py-0.5 ${i * 2 + 1 === sans.length - 1 ? "bg-warn/40" : ""}`}>{b ? <San s={b} /> : ""}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

const FIGS = "\u2654\u2655\u2656\u2657\u2658";
/** A move in figurine notation, with the site’s own piece drawings instead of font symbols. */
export function San({ s }: { s: string }) {
  const parts = s.replace(/\uFE0E/g, "").split(/([\u2654-\u2658])/);
  return (
    <>
      {parts.map((x, i) =>
        FIGS.includes(x) && x ? <Piece key={i} p={6 - FIGS.indexOf(x)} className="-mt-0.5 mr-px inline-block h-[1.15em] w-[1.15em] align-middle" /> : <span key={i}>{x}</span>
      )}
    </>
  );
}

export function pgn(sans: string[], white: string, black: string, result: string) {
  const d = new Date();
  const date = `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`;
  let body = "";
  sans.forEach((s, i) => (body += (i % 2 === 0 ? `${i / 2 + 1}. ` : "") + s.replace(/[♔-♘]︎?/g, (c) => "KQRBN"["♔♕♖♗♘".indexOf(c[0])]) + " "));
  return `[Event "Koshertrivia"]\n[Site "koshertrivia.de/schach"]\n[Date "${date}"]\n[White "${white}"]\n[Black "${black}"]\n[Result "${result}"]\n\n${body}${result}\n`;
}

/** Name used across the multiplayer games. */
const NAME_KEY = "geografik:mpname";
export function storedName() {
  try {
    return localStorage.getItem(NAME_KEY) || getName() || "";
  } catch {
    return "";
  }
}
export function storeName(n: string) {
  try {
    localStorage.setItem(NAME_KEY, n);
  } catch {}
}

export function CopyPgn({ text }: { text: string }) {
  const t = useT();
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      className="text-sm font-bold text-brand"
      onClick={() => {
        navigator.clipboard?.writeText(text).then(() => {
          setOk(true);
          setTimeout(() => setOk(false), 1500);
        });
      }}
    >
      {ok ? t("Kopiert ✓", "Copied ✓") : t("PGN kopieren", "Copy PGN")}
    </button>
  );
}

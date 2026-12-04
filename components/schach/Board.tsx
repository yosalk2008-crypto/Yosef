"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { KING, mFrom, mPromo, mTo, sqName, type Position } from "@/lib/schach/engine";
import { Piece } from "./Pieces";
import { useT } from "@/lib/i18n";

const LIGHT = "#eef3fb";
const DARK = "#7ca3d8";

type Drag = { from: number; x: number; y: number; moved: boolean; wasSel: boolean };

/**
 * Das Brett. `pos` ist die aktuelle Stellung, `movable` die Farbe, die gerade ziehen darf (null = nur ansehen).
 * Züge gehen per Tippen (Figur, dann Feld) oder Ziehen. Der letzte Zug gleitet, wenn er nicht gezogen wurde.
 */
export function Board({
  pos,
  ply,
  flip,
  movable,
  last,
  onMove,
}: {
  pos: Position;
  ply: number;
  flip: boolean;
  movable: "w" | "b" | null;
  last: string | null;
  onMove: (uci: string) => void;
}) {
  const t = useT();
  const ref = useRef<HTMLDivElement>(null);
  const [sel, setSel] = useState<number | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [promo, setPromo] = useState<{ from: number; to: number } | null>(null);
  const dropped = useRef<number>(-1); // ply of a move that was dropped (no slide animation)

  const legal = useMemo(() => (movable && (pos.side ? "b" : "w") === movable ? pos.legal() : []), [pos, ply, movable]); // eslint-disable-line react-hooks/exhaustive-deps
  const targets = useMemo(() => {
    const m = new Map<number, number[]>();
    for (const x of legal) {
      const a = m.get(mFrom(x)) ?? [];
      if (!a.includes(mTo(x))) a.push(mTo(x));
      m.set(mFrom(x), a);
    }
    return m;
  }, [legal]);

  useEffect(() => {
    setSel(null);
    setPromo(null);
  }, [ply, movable]);

  const toSq = (clientX: number, clientY: number) => {
    const r = ref.current!.getBoundingClientRect();
    let f = Math.floor(((clientX - r.left) / r.width) * 8);
    let rk = 7 - Math.floor(((clientY - r.top) / r.height) * 8);
    if (f < 0 || f > 7 || rk < 0 || rk > 7) return -1;
    if (flip) { f = 7 - f; rk = 7 - rk; }
    return rk * 16 + f;
  };
  const mine = (sq: number) => {
    const p = pos.pieceAt(sq);
    return !!p && movable !== null && (p > 8 ? "b" : "w") === movable && (pos.side ? "b" : "w") === movable;
  };

  const tryMove = (from: number, to: number, slid: boolean) => {
    const ms = legal.filter((m) => mFrom(m) === from && mTo(m) === to);
    if (!ms.length) return false;
    if (!slid) dropped.current = ply + 1;
    if (ms.some((m) => mPromo(m))) {
      setPromo({ from, to });
      return true;
    }
    setSel(null);
    onMove(sqName(from) + sqName(to));
    return true;
  };

  const down = (e: React.PointerEvent) => {
    if (promo || e.button > 0) return;
    const sq = toSq(e.clientX, e.clientY);
    if (sq < 0) return;
    if (sel !== null && sel !== sq && targets.get(sel)?.includes(sq)) {
      tryMove(sel, sq, true);
      return;
    }
    if (mine(sq)) {
      e.preventDefault();
      ref.current?.setPointerCapture(e.pointerId);
      setDrag({ from: sq, x: e.clientX, y: e.clientY, moved: false, wasSel: sel === sq });
      setSel(sq);
    } else setSel(null);
  };
  const move = (e: React.PointerEvent) => {
    if (!drag) return;
    const moved = drag.moved || Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > 5;
    setDrag({ ...drag, x: e.clientX, y: e.clientY, moved });
    if (moved) setHover(toSq(e.clientX, e.clientY));
  };
  const up = (e: React.PointerEvent) => {
    if (!drag) return;
    const sq = toSq(e.clientX, e.clientY);
    if (drag.moved) {
      if (sq >= 0 && sq !== drag.from) tryMove(drag.from, sq, false);
    } else if (drag.wasSel) setSel(null);
    setDrag(null);
    setHover(null);
  };

  // where to draw a square (in % of the board)
  const at = (sq: number) => {
    let f = sq & 7, rk = sq >> 4;
    if (flip) { f = 7 - f; rk = 7 - rk; }
    return { left: f * 12.5, top: (7 - rk) * 12.5 };
  };

  const lastFrom = last ? (last.charCodeAt(1) - 49) * 16 + (last.charCodeAt(0) - 97) : -1;
  const lastTo = last ? (last.charCodeAt(3) - 49) * 16 + (last.charCodeAt(2) - 97) : -1;
  const checkSq = pos.inCheck() ? pos.kings[pos.side ? 1 : 0] : -1;
  const slide = last && dropped.current !== ply;
  // castling: the rook slides too
  const rookSlide =
    slide && (pos.pieceAt(lastTo) & 7) === KING && Math.abs((lastTo & 7) - (lastFrom & 7)) === 2
      ? (lastTo & 7) === 6
        ? { from: lastTo + 1, to: lastTo - 1 }
        : { from: lastTo - 2, to: lastTo + 1 }
      : null;

  const squares: React.ReactNode[] = [];
  const pieces: React.ReactNode[] = [];
  const sqTargets = sel !== null ? targets.get(sel) ?? [] : [];
  for (let rk = 0; rk < 8; rk++)
    for (let f = 0; f < 8; f++) {
      const sq = rk * 16 + f;
      const { left, top } = at(sq);
      const light = (rk + f) % 2 === 1;
      const showFile = flip ? rk === 7 : rk === 0;
      const showRank = flip ? f === 7 : f === 0;
      const isT = sqTargets.includes(sq);
      const occ = pos.pieceAt(sq);
      squares.push(
        <div key={sq} className="absolute" style={{ left: `${left}%`, top: `${top}%`, width: "12.5%", height: "12.5%", background: light ? LIGHT : DARK }}>
          {(sq === lastFrom || sq === lastTo) && <div className="absolute inset-0" style={{ background: "rgba(255, 206, 64, 0.5)" }} />}
          {sq === sel && <div className="absolute inset-0" style={{ background: "rgba(63, 134, 221, 0.45)" }} />}
          {sq === checkSq && <div className="absolute inset-0" style={{ background: "radial-gradient(circle, rgba(214,69,61,.95) 0%, rgba(214,69,61,.55) 45%, rgba(214,69,61,0) 75%)" }} />}
          {hover === sq && drag?.moved && <div className="absolute inset-0" style={{ boxShadow: "inset 0 0 0 4px rgba(44,42,53,.55)" }} />}
          {isT && !occ && <div className="absolute left-1/2 top-1/2 h-[28%] w-[28%] -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ background: "rgba(44,42,53,.28)" }} />}
          {isT && occ ? <div className="absolute inset-[3%] rounded-full" style={{ boxShadow: "inset 0 0 0 5px rgba(44,42,53,.3)" }} /> : null}
          {showFile && <span className="pointer-events-none absolute bottom-[2%] right-[5%] text-[10px] font-extrabold sm:text-xs" style={{ color: light ? DARK : LIGHT }}>{"abcdefgh"[f]}</span>}
          {showRank && <span className="pointer-events-none absolute left-[5%] top-[2%] text-[10px] font-extrabold sm:text-xs" style={{ color: light ? DARK : LIGHT }}>{rk + 1}</span>}
        </div>
      );
      if (occ) {
        const dragging = drag?.moved && drag.from === sq;
        let anim: React.CSSProperties | undefined;
        const from = slide && sq === lastTo ? lastFrom : rookSlide && sq === rookSlide.to ? rookSlide.from : -1;
        if (from >= 0) {
          const a = at(from);
          anim = { ["--dx" as string]: `${((a.left - left) / 12.5) * 100}%`, ["--dy" as string]: `${((a.top - top) / 12.5) * 100}%`, animation: "ch-slide .18s ease-out" };
        }
        pieces.push(
          <div
            key={`${sq}:${occ}:${from >= 0 ? ply : 0}`}
            className="pointer-events-none absolute"
            style={{ left: `${left}%`, top: `${top}%`, width: "12.5%", height: "12.5%", opacity: dragging ? 0.3 : 1, ...anim }}
          >
            <Piece p={occ} className="h-full w-full p-[4%]" />
          </div>
        );
      }
    }

  let ghost: React.ReactNode = null;
  if (drag?.moved && ref.current) {
    const r = ref.current.getBoundingClientRect();
    const s = r.width / 8;
    ghost = (
      <div className="pointer-events-none absolute z-20" style={{ width: s * 1.15, height: s * 1.15, left: drag.x - r.left - s * 0.575, top: drag.y - r.top - s * 0.7 }}>
        <Piece p={pos.pieceAt(drag.from)} className="h-full w-full drop-shadow-[0_6px_4px_rgba(0,0,0,.3)]" />
      </div>
    );
  }

  let picker: React.ReactNode = null;
  if (promo) {
    const { left, top } = at(promo.to);
    const down = top > 40; // opens upwards from the bottom edge
    const black = pos.side !== 0;
    picker = (
      <div className="absolute inset-0 z-30 bg-ink/40" onPointerDown={(e) => { e.stopPropagation(); setPromo(null); }}>
        <div
          className="absolute flex overflow-hidden rounded-xl bg-white shadow-xl"
          style={{ left: `${left}%`, top: down ? `${top - 37.5}%` : `${top}%`, width: "12.5%", height: "50%", flexDirection: down ? "column-reverse" : "column" }}
          role="dialog"
          aria-label={t("Umwandeln in", "Promote to")}
        >
          {(["q", "r", "b", "n"] as const).map((ch) => (
            <button
              key={ch}
              type="button"
              className="flex-1 hover:bg-brand-soft"
              aria-label={ch}
              onPointerDown={(e) => {
                e.stopPropagation();
                setPromo(null);
                setSel(null);
                onMove(sqName(promo.from) + sqName(promo.to) + ch);
              }}
            >
              <Piece p={" pnbrqk".indexOf(ch) | (black ? 8 : 0)} className="h-full w-full p-[6%]" />
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      ref={ref}
      className="relative aspect-square w-full touch-none select-none overflow-hidden rounded-xl"
      style={{ boxShadow: "0 5px 0 #4b6f9e" }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={() => { setDrag(null); setHover(null); }}
    >
      {squares}
      {pieces}
      {ghost}
      {picker}
    </div>
  );
}

/**
 * Schach: Regeln, Zuggenerator und Bot-Suche (0x88-Brett, ohne Bibliotheken).
 * Felder: sq = rank * 16 + file, a1 = 0, h8 = 119. Figuren: 1 Bauer … 6 König, schwarz + 8.
 */

export type Color = "w" | "b";
export const PAWN = 1, KNIGHT = 2, BISHOP = 3, ROOK = 4, QUEEN = 5, KING = 6;
const BLACK = 8;

const N_OFF = [-33, -31, -18, -14, 14, 18, 31, 33];
const B_OFF = [-17, -15, 15, 17];
const R_OFF = [-16, -1, 1, 16];
const K_OFF = [-17, -16, -15, -1, 1, 15, 16, 17];

// move flags
const CAP = 1, EP = 2, CASTLE = 4, DOUBLE = 8;
export const mFrom = (m: number) => m & 127;
export const mTo = (m: number) => (m >> 7) & 127;
export const mPromo = (m: number) => (m >> 14) & 7;
const mFlags = (m: number) => (m >> 17) & 15;
const mk = (from: number, to: number, promo = 0, flags = 0) => from | (to << 7) | (promo << 14) | (flags << 17);

export const sqName = (sq: number) => "abcdefgh"[sq & 7] + ((sq >> 4) + 1);
export const sqOf = (s: string) => (s.charCodeAt(1) - 49) * 16 + (s.charCodeAt(0) - 97);
const PROMO_CH = ["", "", "n", "b", "r", "q"];
export const uciOf = (m: number) => sqName(mFrom(m)) + sqName(mTo(m)) + (mPromo(m) ? PROMO_CH[mPromo(m)] : "");

// castling rights: 1 = white short, 2 = white long, 4 = black short, 8 = black long
const CASTLE_MASK = new Array(128).fill(15);
CASTLE_MASK[0] = 13; CASTLE_MASK[7] = 14; CASTLE_MASK[4] = 12;
CASTLE_MASK[112] = 7; CASTLE_MASK[119] = 11; CASTLE_MASK[116] = 3;

// ---------- zobrist (two 32-bit halves) ----------
let seed = 0x9e3779b9;
const rnd = () => {
  seed ^= seed << 13; seed >>>= 0;
  seed ^= seed >>> 17;
  seed ^= seed << 5; seed >>>= 0;
  return seed;
};
const ZP_LO = new Uint32Array(16 * 128), ZP_HI = new Uint32Array(16 * 128);
for (let i = 0; i < 16 * 128; i++) { ZP_LO[i] = rnd(); ZP_HI[i] = rnd(); }
const ZC_LO = new Uint32Array(16), ZC_HI = new Uint32Array(16);
for (let i = 0; i < 16; i++) { ZC_LO[i] = rnd(); ZC_HI[i] = rnd(); }
const ZE_LO = new Uint32Array(128), ZE_HI = new Uint32Array(128);
for (let i = 0; i < 128; i++) { ZE_LO[i] = rnd(); ZE_HI[i] = rnd(); }
const ZS_LO = rnd(), ZS_HI = rnd();

export const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

type Undo = { m: number; cap: number; castle: number; ep: number; half: number; lo: number; hi: number };

export type Status = { over: boolean; result: "1-0" | "0-1" | "1/2-1/2" | null; reason: "mate" | "stalemate" | "fifty" | "repetition" | "material" | null };
export type MoveInfo = { from: string; to: string; promo?: string; uci: string; san: string; piece: number; captured: number; castle: boolean };

export class Position {
  b = new Int8Array(128);
  side = 0; // 0 white, 8 black
  castle = 0;
  ep = -1;
  half = 0;
  full = 1;
  kings = [4, 116];
  lo = 0;
  hi = 0;
  stack: Undo[] = [];
  /** hashes of all positions so far (for repetitions): [lo, hi, lo, hi …] */
  hist: number[] = [];

  constructor(fen = START_FEN) {
    this.load(fen);
  }

  load(fen: string) {
    const [board, side, castle, ep, half, full] = fen.trim().split(/\s+/);
    this.b.fill(0);
    let r = 7, f = 0;
    for (const ch of board) {
      if (ch === "/") { r--; f = 0; continue; }
      if (/\d/.test(ch)) { f += +ch; continue; }
      const lower = ch.toLowerCase();
      const t = " pnbrqk".indexOf(lower);
      const p = t | (ch === lower ? BLACK : 0);
      const sq = r * 16 + f;
      this.b[sq] = p;
      if (t === KING) this.kings[ch === lower ? 1 : 0] = sq;
      f++;
    }
    this.side = side === "b" ? BLACK : 0;
    this.castle = (castle?.includes("K") ? 1 : 0) | (castle?.includes("Q") ? 2 : 0) | (castle?.includes("k") ? 4 : 0) | (castle?.includes("q") ? 8 : 0);
    this.ep = ep && ep !== "-" ? sqOf(ep) : -1;
    this.half = +(half || 0);
    this.full = +(full || 1);
    this.stack = [];
    this.rehash();
    this.hist = [this.lo, this.hi];
  }

  rehash() {
    let lo = 0, hi = 0;
    for (let sq = 0; sq < 128; sq++) {
      if (sq & 0x88) { sq += 7; continue; }
      const p = this.b[sq];
      if (p) { lo ^= ZP_LO[p * 128 + sq]; hi ^= ZP_HI[p * 128 + sq]; }
    }
    lo ^= ZC_LO[this.castle]; hi ^= ZC_HI[this.castle];
    if (this.ep >= 0) { lo ^= ZE_LO[this.ep]; hi ^= ZE_HI[this.ep]; }
    if (this.side) { lo ^= ZS_LO; hi ^= ZS_HI; }
    this.lo = lo >>> 0; this.hi = hi >>> 0;
  }

  fen() {
    let s = "";
    for (let r = 7; r >= 0; r--) {
      let e = 0;
      for (let f = 0; f < 8; f++) {
        const p = this.b[r * 16 + f];
        if (!p) { e++; continue; }
        if (e) { s += e; e = 0; }
        const ch = " pnbrqk"[p & 7];
        s += p & BLACK ? ch : ch.toUpperCase();
      }
      if (e) s += e;
      if (r) s += "/";
    }
    const c = (this.castle & 1 ? "K" : "") + (this.castle & 2 ? "Q" : "") + (this.castle & 4 ? "k" : "") + (this.castle & 8 ? "q" : "");
    return `${s} ${this.side ? "b" : "w"} ${c || "-"} ${this.ep >= 0 ? sqName(this.ep) : "-"} ${this.half} ${this.full}`;
  }

  /** Is `sq` attacked by color `by` (0 or 8)? */
  attacked(sq: number, by: number): boolean {
    const b = this.b;
    if (by === 0) {
      let s = sq - 15; if (!(s & 0x88) && b[s] === PAWN) return true;
      s = sq - 17; if (!(s & 0x88) && b[s] === PAWN) return true;
    } else {
      let s = sq + 15; if (!(s & 0x88) && b[s] === (PAWN | BLACK)) return true;
      s = sq + 17; if (!(s & 0x88) && b[s] === (PAWN | BLACK)) return true;
    }
    const kn = KNIGHT | by, kg = KING | by, bi = BISHOP | by, rk = ROOK | by, qn = QUEEN | by;
    for (let i = 0; i < 8; i++) {
      let s = sq + N_OFF[i]; if (!(s & 0x88) && b[s] === kn) return true;
      s = sq + K_OFF[i]; if (!(s & 0x88) && b[s] === kg) return true;
    }
    for (let i = 0; i < 4; i++) {
      const d = B_OFF[i];
      for (let s = sq + d; !(s & 0x88); s += d) {
        const p = b[s];
        if (p) { if (p === bi || p === qn) return true; break; }
      }
      const e = R_OFF[i];
      for (let s = sq + e; !(s & 0x88); s += e) {
        const p = b[s];
        if (p) { if (p === rk || p === qn) return true; break; }
      }
    }
    return false;
  }

  inCheck() {
    return this.attacked(this.kings[this.side ? 1 : 0], this.side ^ BLACK);
  }

  /** Pseudo-legal moves (captures only: captures and promotions). */
  gen(out: number[], capsOnly = false) {
    const b = this.b, us = this.side, them = us ^ BLACK;
    for (let sq = 0; sq < 128; sq++) {
      if (sq & 0x88) { sq += 7; continue; }
      const p = b[sq];
      if (!p || (p & BLACK) !== us) continue;
      const t = p & 7;
      if (t === PAWN) {
        const dir = us ? -16 : 16;
        const startRank = us ? 6 : 1;
        const lastRank = us ? 0 : 7;
        const to = sq + dir;
        if (!(to & 0x88) && !b[to]) {
          if (to >> 4 === lastRank) {
            out.push(mk(sq, to, QUEEN));
            if (!capsOnly) { out.push(mk(sq, to, KNIGHT)); out.push(mk(sq, to, ROOK)); out.push(mk(sq, to, BISHOP)); }
          } else if (!capsOnly) {
            out.push(mk(sq, to));
            if (sq >> 4 === startRank && !b[to + dir]) out.push(mk(sq, to + dir, 0, DOUBLE));
          }
        }
        for (const side of [-1, 1]) {
          const c = to + side;
          if (c & 0x88) continue;
          const q = b[c];
          if (q && (q & BLACK) === them) {
            if (c >> 4 === lastRank) {
              out.push(mk(sq, c, QUEEN, CAP));
              if (!capsOnly) { out.push(mk(sq, c, KNIGHT, CAP)); out.push(mk(sq, c, ROOK, CAP)); out.push(mk(sq, c, BISHOP, CAP)); }
            } else out.push(mk(sq, c, 0, CAP));
          } else if (c === this.ep) out.push(mk(sq, c, 0, CAP | EP));
        }
        continue;
      }
      if (t === KNIGHT || t === KING) {
        const offs = t === KNIGHT ? N_OFF : K_OFF;
        for (let i = 0; i < 8; i++) {
          const to = sq + offs[i];
          if (to & 0x88) continue;
          const q = b[to];
          if (!q) { if (!capsOnly) out.push(mk(sq, to)); }
          else if ((q & BLACK) === them) out.push(mk(sq, to, 0, CAP));
        }
        if (t === KING && !capsOnly) {
          if (us === 0 && sq === 4) {
            if (this.castle & 1 && !b[5] && !b[6] && b[7] === ROOK && !this.attacked(4, them) && !this.attacked(5, them) && !this.attacked(6, them)) out.push(mk(4, 6, 0, CASTLE));
            if (this.castle & 2 && !b[3] && !b[2] && !b[1] && b[0] === ROOK && !this.attacked(4, them) && !this.attacked(3, them) && !this.attacked(2, them)) out.push(mk(4, 2, 0, CASTLE));
          } else if (us === BLACK && sq === 116) {
            if (this.castle & 4 && !b[117] && !b[118] && b[119] === (ROOK | BLACK) && !this.attacked(116, them) && !this.attacked(117, them) && !this.attacked(118, them)) out.push(mk(116, 118, 0, CASTLE));
            if (this.castle & 8 && !b[115] && !b[114] && !b[113] && b[112] === (ROOK | BLACK) && !this.attacked(116, them) && !this.attacked(115, them) && !this.attacked(114, them)) out.push(mk(116, 114, 0, CASTLE));
          }
        }
        continue;
      }
      const dirs = t === BISHOP ? B_OFF : t === ROOK ? R_OFF : K_OFF;
      for (let i = 0; i < dirs.length; i++) {
        const d = dirs[i];
        for (let to = sq + d; !(to & 0x88); to += d) {
          const q = b[to];
          if (!q) { if (!capsOnly) out.push(mk(sq, to)); continue; }
          if ((q & BLACK) === them) out.push(mk(sq, to, 0, CAP));
          break;
        }
      }
    }
    return out;
  }

  private xp(p: number, sq: number) {
    this.lo ^= ZP_LO[p * 128 + sq];
    this.hi ^= ZP_HI[p * 128 + sq];
  }

  /** Plays a pseudo-legal move; returns false (and takes it back) if it leaves the own king in check. */
  make(m: number): boolean {
    const b = this.b;
    const from = mFrom(m), to = mTo(m), promo = mPromo(m), fl = mFlags(m);
    const p = b[from], us = this.side;
    const capSq = fl & EP ? to + (us ? 16 : -16) : to;
    const cap = fl & CAP ? b[capSq] : 0;
    this.stack.push({ m, cap, castle: this.castle, ep: this.ep, half: this.half, lo: this.lo, hi: this.hi });

    this.xp(p, from);
    b[from] = 0;
    if (cap) { this.xp(cap, capSq); b[capSq] = 0; }
    const np = promo ? promo | us : p;
    b[to] = np;
    this.xp(np, to);
    if (fl & CASTLE) {
      const [rf, rt] = to === 6 ? [7, 5] : to === 2 ? [0, 3] : to === 118 ? [119, 117] : [112, 115];
      const r = b[rf];
      this.xp(r, rf); b[rf] = 0; b[rt] = r; this.xp(r, rt);
    }
    if ((p & 7) === KING) this.kings[us ? 1 : 0] = to;

    this.lo ^= ZC_LO[this.castle]; this.hi ^= ZC_HI[this.castle];
    this.castle &= CASTLE_MASK[from] & CASTLE_MASK[to];
    this.lo ^= ZC_LO[this.castle]; this.hi ^= ZC_HI[this.castle];

    if (this.ep >= 0) { this.lo ^= ZE_LO[this.ep]; this.hi ^= ZE_HI[this.ep]; }
    this.ep = -1;
    if (fl & DOUBLE) {
      // only remember the en-passant square if an enemy pawn could actually take (keeps repetitions exact)
      const enemy = PAWN | (us ^ BLACK);
      if ((!((to - 1) & 0x88) && b[to - 1] === enemy) || (!((to + 1) & 0x88) && b[to + 1] === enemy)) {
        this.ep = (from + to) >> 1;
        this.lo ^= ZE_LO[this.ep]; this.hi ^= ZE_HI[this.ep];
      }
    }
    this.half = (p & 7) === PAWN || cap ? 0 : this.half + 1;
    if (us) this.full++;
    this.side ^= BLACK;
    this.lo ^= ZS_LO; this.hi ^= ZS_HI;
    this.lo >>>= 0; this.hi >>>= 0;
    this.hist.push(this.lo, this.hi);

    if (this.attacked(this.kings[us ? 1 : 0], this.side)) {
      this.unmake();
      return false;
    }
    return true;
  }

  unmake() {
    const top = this.stack[this.stack.length - 1];
    if (top && top.m === 0) return this.unmakeNull();
    const u = this.stack.pop();
    if (!u) return;
    this.hist.length -= 2;
    const b = this.b;
    const { m, cap } = u;
    const from = mFrom(m), to = mTo(m), promo = mPromo(m), fl = mFlags(m);
    this.side ^= BLACK;
    const us = this.side;
    const p = promo ? PAWN | us : b[to];
    b[from] = p;
    b[to] = 0;
    if (cap) b[fl & EP ? to + (us ? 16 : -16) : to] = cap;
    if (fl & CASTLE) {
      const [rf, rt] = to === 6 ? [7, 5] : to === 2 ? [0, 3] : to === 118 ? [119, 117] : [112, 115];
      b[rf] = b[rt]; b[rt] = 0;
    }
    if ((p & 7) === KING) this.kings[us ? 1 : 0] = from;
    this.castle = u.castle;
    this.ep = u.ep;
    this.half = u.half;
    if (us) this.full--;
    this.lo = u.lo;
    this.hi = u.hi;
  }

  makeNull() {
    this.stack.push({ m: 0, cap: 0, castle: this.castle, ep: this.ep, half: this.half, lo: this.lo, hi: this.hi });
    if (this.ep >= 0) { this.lo ^= ZE_LO[this.ep]; this.hi ^= ZE_HI[this.ep]; }
    this.ep = -1;
    this.side ^= BLACK;
    this.lo = (this.lo ^ ZS_LO) >>> 0; this.hi = (this.hi ^ ZS_HI) >>> 0;
    this.half++;
    this.hist.push(this.lo, this.hi);
  }
  unmakeNull() {
    const u = this.stack.pop()!;
    this.hist.length -= 2;
    this.side ^= BLACK;
    this.ep = u.ep; this.half = u.half; this.lo = u.lo; this.hi = u.hi;
  }

  legal(): number[] {
    const out: number[] = [];
    for (const m of this.gen([])) if (this.make(m)) { this.unmake(); out.push(m); }
    return out;
  }

  /** How often the current position occurred before (same side, castling rights, en passant). */
  repeats() {
    const h = this.hist, n = h.length / 2 - 1;
    let c = 0;
    for (let i = n - 2; i >= 0 && i >= n - this.half; i -= 2) if (h[i * 2] === this.lo && h[i * 2 + 1] === this.hi) c++;
    return c;
  }

  insufficient() {
    const minors: number[] = [];
    for (let sq = 0; sq < 128; sq++) {
      if (sq & 0x88) { sq += 7; continue; }
      const t = this.b[sq] & 7;
      if (!t || t === KING) continue;
      if (t === PAWN || t === ROOK || t === QUEEN) return false;
      minors.push(t === BISHOP ? 10 + (((sq >> 4) + (sq & 7)) & 1) : 1);
    }
    if (minors.length <= 1) return true;
    // only bishops, all on the same colour
    return minors.every((x) => x >= 10) && minors.every((x) => x === minors[0]);
  }

  status(): Status {
    const moves = this.legal();
    if (!moves.length) {
      if (this.inCheck()) return { over: true, result: this.side ? "1-0" : "0-1", reason: "mate" };
      return { over: true, result: "1/2-1/2", reason: "stalemate" };
    }
    if (this.half >= 100) return { over: true, result: "1/2-1/2", reason: "fifty" };
    if (this.repeats() >= 2) return { over: true, result: "1/2-1/2", reason: "repetition" };
    if (this.insufficient()) return { over: true, result: "1/2-1/2", reason: "material" };
    return { over: false, result: null, reason: null };
  }

  /** Figurine SAN (♘f3, exd5, O-O, e8=♕+). */
  san(m: number, legal = this.legal()): string {
    const from = mFrom(m), to = mTo(m), fl = mFlags(m), promo = mPromo(m);
    const p = this.b[from], t = p & 7;
    let s: string;
    if (fl & CASTLE) s = (to & 7) === 6 ? "O-O" : "O-O-O";
    else if (t === PAWN) {
      s = fl & CAP ? "abcdefgh"[from & 7] + "x" + sqName(to) : sqName(to);
      if (promo) s += "=" + FIG[promo];
    } else {
      const rivals = legal.filter((x) => x !== m && mTo(x) === to && this.b[mFrom(x)] === p);
      let dis = "";
      if (rivals.length) {
        const sameFile = rivals.some((x) => (mFrom(x) & 7) === (from & 7));
        const sameRank = rivals.some((x) => mFrom(x) >> 4 === from >> 4);
        dis = !sameFile ? "abcdefgh"[from & 7] : !sameRank ? String((from >> 4) + 1) : sqName(from);
      }
      s = FIG[t] + dis + (fl & CAP ? "x" : "") + sqName(to);
    }
    if (this.make(m)) {
      if (this.inCheck()) s += this.legal().length ? "+" : "#";
      this.unmake();
    }
    return s;
  }

  info(m: number, legal?: number[]): MoveInfo {
    const fl = mFlags(m);
    const capSq = fl & EP ? mTo(m) + (this.side ? 16 : -16) : mTo(m);
    return {
      from: sqName(mFrom(m)),
      to: sqName(mTo(m)),
      promo: mPromo(m) ? PROMO_CH[mPromo(m)] : undefined,
      uci: uciOf(m),
      san: this.san(m, legal),
      piece: this.b[mFrom(m)],
      captured: fl & CAP ? this.b[capSq] : 0,
      castle: !!(fl & CASTLE),
    };
  }

  findUci(uci: string): number {
    const from = sqOf(uci.slice(0, 2)), to = sqOf(uci.slice(2, 4));
    const pr = uci[4] ? PROMO_CH.indexOf(uci[4]) : 0;
    return this.legal().find((m) => mFrom(m) === from && mTo(m) === to && mPromo(m) === pr) ?? 0;
  }

  pieceAt(sq: number) {
    return this.b[sq];
  }
}

const FIG = ["", "", "♘︎", "♗︎", "♖︎", "♕︎", "♔︎"];

// ======================================================================
// Bewertung
// ======================================================================

// tables from White’s view, rank 8 first (as written on paper)
const T_P = [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5, 0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0];
const T_PE = [0,0,0,0,0,0,0,0, 90,90,90,90,90,90,90,90, 55,55,55,55,55,55,55,55, 32,32,32,32,32,32,32,32, 16,16,16,16,16,16,16,16, 6,6,6,6,6,6,6,6, 0,0,0,0,0,0,0,0, 0,0,0,0,0,0,0,0];
const T_N = [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30, -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50];
const T_B = [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10, -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10, -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20];
const T_R = [0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0];
const T_Q = [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5, 0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20];
const T_K = [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10, 20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20];
const T_KE = [-50,-40,-30,-20,-20,-30,-40,-50, -30,-20,-10,0,0,-10,-20,-30, -30,-10,20,30,30,20,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,20,30,30,20,-10,-30, -30,-30,0,0,0,0,-30,-30, -50,-30,-30,-30,-30,-30,-30,-50];
const VAL = [0, 100, 320, 330, 500, 900, 0];
const MG = [[], T_P, T_N, T_B, T_R, T_Q, T_K];
const EG = [[], T_PE, T_N, T_B, T_R, T_Q, T_KE];
const PHASE = [0, 0, 1, 1, 2, 4, 0];

/** Score from the side to move’s view, in centipawns. */
export function evaluate(pos: Position): number {
  const b = pos.b;
  let mg = 0, eg = 0, phase = 0;
  const bishops = [0, 0], mat = [0, 0];
  const pawnFiles = [new Int8Array(10), new Int8Array(10)];
  const pawns: number[] = [];
  for (let sq = 0; sq < 128; sq++) {
    if (sq & 0x88) { sq += 7; continue; }
    const p = b[sq];
    if (!p) continue;
    const t = p & 7, black = p & BLACK ? 1 : 0;
    const r = sq >> 4, f = sq & 7;
    const idx = black ? r * 8 + f : (7 - r) * 8 + f;
    const sgn = black ? -1 : 1;
    mg += sgn * (VAL[t] + MG[t][idx]);
    eg += sgn * (VAL[t] + EG[t][idx]);
    phase += PHASE[t];
    mat[black] += VAL[t];
    if (t === BISHOP) bishops[black]++;
    if (t === PAWN) { pawnFiles[black][f + 1]++; pawns.push(sq | (black << 8)); }
  }
  // pawn structure
  for (const x of pawns) {
    const sq = x & 255, black = x >> 8, f = sq & 7, r = sq >> 4;
    const sgn = black ? -1 : 1;
    const own = pawnFiles[black], opp = pawnFiles[black ^ 1];
    if (!own[f] && !own[f + 2]) { mg -= sgn * 12; eg -= sgn * 18; }
    if (own[f + 1] > 1) { mg -= sgn * 8; eg -= sgn * 12; }
    if (!opp[f] && !opp[f + 1] && !opp[f + 2]) {
      const adv = black ? 7 - r : r;
      eg += sgn * adv * adv * 4;
      mg += sgn * adv * 3;
    } else {
      // passed if no enemy pawn ahead on own or neighbouring files
      let passed = true;
      for (const y of pawns) {
        if (y >> 8 === black) continue;
        const s2 = y & 255, f2 = s2 & 7, r2 = s2 >> 4;
        if (Math.abs(f2 - f) <= 1 && (black ? r2 < r : r2 > r)) { passed = false; break; }
      }
      if (passed) {
        const adv = black ? 7 - r : r;
        eg += sgn * adv * adv * 4;
        mg += sgn * adv * 3;
      }
    }
  }
  if (bishops[0] >= 2) { mg += 30; eg += 45; }
  if (bishops[1] >= 2) { mg -= 30; eg -= 45; }
  if (phase > 24) phase = 24;
  let score = Math.round((mg * phase + eg * (24 - phase)) / 24);

  // mop-up: the side that is clearly ahead drives the lone king to the edge
  const diff = mat[0] - mat[1];
  if (phase <= 8 && Math.abs(diff) >= 300) {
    const strong = diff > 0 ? 0 : 1;
    const wk = pos.kings[strong], lk = pos.kings[strong ^ 1];
    const cd = (s: number) => Math.max(3 - (s & 7), (s & 7) - 4) + Math.max(3 - (s >> 4), (s >> 4) - 4);
    const dist = Math.abs((wk & 7) - (lk & 7)) + Math.abs((wk >> 4) - (lk >> 4));
    const bonus = cd(lk) * 10 + (14 - dist) * 4;
    score += strong === 0 ? bonus : -bonus;
  }
  return pos.side ? -score : score;
}

// ======================================================================
// Suche
// ======================================================================

export const MATE = 30000;
const INF = 32000;
const TT_BITS = 19;
const TT_SIZE = 1 << TT_BITS;
const TT_MASK = TT_SIZE - 1;
const EXACT = 1, LOWER = 2, UPPER = 3;

export type SearchOpts = {
  /** fixed depth (weak bots) */
  depth?: number;
  /** time budget in ms (strong bots) */
  ms?: number;
  /** random noise (centipawns) added to every root move – makes weak bots err */
  noise?: number;
  /** chance to play a random legal move */
  blunder?: number;
};
export type SearchResult = { move: string; score: number; depth: number; nodes: number };

class Stop extends Error {}

export class Searcher {
  ttLo = new Uint32Array(TT_SIZE);
  ttHi = new Uint32Array(TT_SIZE);
  ttMove = new Int32Array(TT_SIZE);
  ttScore = new Int32Array(TT_SIZE);
  ttDepth = new Int8Array(TT_SIZE);
  ttFlag = new Int8Array(TT_SIZE);
  killers = new Int32Array(128 * 2);
  history = new Int32Array(16 * 128);
  nodes = 0;
  deadline = 0;
  useClock = false;

  private probe(pos: Position) {
    const i = pos.lo & TT_MASK;
    return this.ttFlag[i] && this.ttLo[i] === pos.lo && this.ttHi[i] === pos.hi ? i : -1;
  }
  private store(pos: Position, depth: number, flag: number, score: number, move: number, ply: number) {
    const i = pos.lo & TT_MASK;
    if (this.ttFlag[i] && this.ttLo[i] === pos.lo && this.ttHi[i] === pos.hi && this.ttDepth[i] > depth && flag !== EXACT) return;
    if (score > MATE - 500) score += ply;
    else if (score < -MATE + 500) score -= ply;
    this.ttLo[i] = pos.lo; this.ttHi[i] = pos.hi; this.ttMove[i] = move; this.ttScore[i] = score; this.ttDepth[i] = depth; this.ttFlag[i] = flag;
  }

  private order(pos: Position, moves: number[], ttm: number, ply: number) {
    const sc = new Int32Array(moves.length);
    const k1 = this.killers[ply * 2], k2 = this.killers[ply * 2 + 1];
    for (let i = 0; i < moves.length; i++) {
      const m = moves[i];
      if (m === ttm) sc[i] = 1 << 30;
      else if (mFlags(m) & CAP) {
        const victim = mFlags(m) & EP ? PAWN : pos.b[mTo(m)] & 7;
        sc[i] = 1e6 + VAL[victim] * 10 - (pos.b[mFrom(m)] & 7);
      } else if (mPromo(m)) sc[i] = 9e5 + mPromo(m);
      else if (m === k1) sc[i] = 8e5;
      else if (m === k2) sc[i] = 7e5;
      else sc[i] = this.history[pos.b[mFrom(m)] * 128 + mTo(m)];
    }
    return sc;
  }

  private pick(moves: number[], sc: Int32Array, i: number) {
    let best = i;
    for (let j = i + 1; j < moves.length; j++) if (sc[j] > sc[best]) best = j;
    if (best !== i) {
      const m = moves[i]; moves[i] = moves[best]; moves[best] = m;
      const s = sc[i]; sc[i] = sc[best]; sc[best] = s;
    }
    return moves[i];
  }

  private tick() {
    if (this.useClock && (++this.nodes & 1023) === 0 && performance.now() > this.deadline) throw new Stop();
    if (!this.useClock) this.nodes++;
  }

  qsearch(pos: Position, alpha: number, beta: number, ply: number): number {
    this.tick();
    const stand = evaluate(pos);
    if (stand >= beta) return stand;
    if (stand > alpha) alpha = stand;
    if (ply > 60) return stand;
    const moves = pos.gen([], true);
    const sc = this.order(pos, moves, 0, Math.min(ply, 127));
    for (let i = 0; i < moves.length; i++) {
      const m = this.pick(moves, sc, i);
      // delta pruning
      if (!mPromo(m) && stand + VAL[pos.b[mTo(m)] & 7] + 200 < alpha) continue;
      if (!pos.make(m)) continue;
      const s = -this.qsearch(pos, -beta, -alpha, ply + 1);
      pos.unmake();
      if (s >= beta) return s;
      if (s > alpha) alpha = s;
    }
    return alpha;
  }

  negamax(pos: Position, depth: number, alpha: number, beta: number, ply: number, nullOk: boolean): number {
    if (ply > 0 && (pos.half >= 100 || pos.repeats() >= 1)) return 0;
    const check = pos.inCheck();
    if (check) depth++;
    if (depth <= 0) return this.qsearch(pos, alpha, beta, ply);
    this.tick();
    if (ply >= 120) return evaluate(pos);

    let ttm = 0;
    const ti = this.probe(pos);
    if (ti >= 0) {
      ttm = this.ttMove[ti];
      if (ply > 0 && this.ttDepth[ti] >= depth) {
        let s = this.ttScore[ti];
        if (s > MATE - 500) s -= ply;
        else if (s < -MATE + 500) s += ply;
        const f = this.ttFlag[ti];
        if (f === EXACT || (f === LOWER && s >= beta) || (f === UPPER && s <= alpha)) return s;
      }
    }

    // null move
    if (nullOk && !check && depth >= 3 && ply > 0 && beta < MATE - 500 && this.hasPieces(pos) && evaluate(pos) >= beta) {
      pos.makeNull();
      const s = -this.negamax(pos, depth - 3, -beta, -beta + 1, ply + 1, false);
      pos.unmakeNull();
      if (s >= beta) return beta;
    }

    const moves = pos.gen([]);
    const sc = this.order(pos, moves, ttm, ply);
    const a0 = alpha;
    let best = -INF, bestM = 0, legal = 0;
    for (let i = 0; i < moves.length; i++) {
      const m = this.pick(moves, sc, i);
      if (!pos.make(m)) continue;
      legal++;
      const quiet = !(mFlags(m) & CAP) && !mPromo(m);
      let s: number;
      if (legal === 1) s = -this.negamax(pos, depth - 1, -beta, -alpha, ply + 1, true);
      else {
        const r = depth >= 3 && legal > 3 && quiet && !check && !pos.inCheck() ? (legal > 8 ? 2 : 1) : 0;
        s = -this.negamax(pos, depth - 1 - r, -alpha - 1, -alpha, ply + 1, true);
        if (s > alpha && (r || s < beta)) s = -this.negamax(pos, depth - 1, -beta, -alpha, ply + 1, true);
      }
      pos.unmake();
      if (s > best) { best = s; bestM = m; }
      if (s > alpha) alpha = s;
      if (alpha >= beta) {
        if (quiet) {
          if (this.killers[ply * 2] !== m) { this.killers[ply * 2 + 1] = this.killers[ply * 2]; this.killers[ply * 2] = m; }
          const hi = pos.b[mFrom(m)] * 128 + mTo(m);
          this.history[hi] = Math.min(this.history[hi] + depth * depth, 600000);
        }
        break;
      }
    }
    if (!legal) return check ? -MATE + ply : 0;
    this.store(pos, depth, best >= beta ? LOWER : best <= a0 ? UPPER : EXACT, best, bestM, ply);
    return best;
  }

  private hasPieces(pos: Position) {
    for (let sq = 0; sq < 128; sq++) {
      if (sq & 0x88) { sq += 7; continue; }
      const p = pos.b[sq];
      if (p && (p & BLACK) === pos.side && (p & 7) !== PAWN && (p & 7) !== KING) return true;
    }
    return false;
  }

  search(pos: Position, o: SearchOpts): SearchResult {
    this.nodes = 0;
    this.killers.fill(0);
    this.history.fill(0);
    const legal = pos.legal();
    if (!legal.length) return { move: "", score: 0, depth: 0, nodes: 0 };
    if (o.blunder && Math.random() < o.blunder) return { move: uciOf(legal[Math.floor(Math.random() * legal.length)]), score: 0, depth: 0, nodes: 0 };
    if (legal.length === 1) return { move: uciOf(legal[0]), score: 0, depth: 0, nodes: 0 };

    // weak bots: score every root move with a full window and add noise
    if (o.noise) {
      this.useClock = false;
      const d = o.depth ?? 2;
      let best = legal[0], bestS = -INF, bestRaw = 0;
      for (const m of legal) {
        pos.make(m);
        const s = -this.negamax(pos, d - 1, -INF, INF, 1, false);
        pos.unmake();
        const noisy = s + (Math.random() * 2 - 1) * o.noise;
        if (noisy > bestS) { bestS = noisy; best = m; bestRaw = s; }
      }
      return { move: uciOf(best), score: bestRaw, depth: d, nodes: this.nodes };
    }

    const root = pos.stack.length;
    this.useClock = !!o.ms;
    this.deadline = performance.now() + (o.ms ?? 0);
    const maxDepth = o.depth ?? 64;
    let bestM = legal[0], bestS = 0, done = 0;
    const order = [...legal];
    for (let d = 1; d <= maxDepth; d++) {
      try {
        let alpha = -INF, curBest = order[0], curS = -INF;
        for (let i = 0; i < order.length; i++) {
          const m = order[i];
          pos.make(m);
          let s: number;
          if (i === 0) s = -this.negamax(pos, d - 1, -INF, -alpha, 1, true);
          else {
            s = -this.negamax(pos, d - 1, -alpha - 1, -alpha, 1, true);
            if (s > alpha) s = -this.negamax(pos, d - 1, -INF, -alpha, 1, true);
          }
          pos.unmake();
          if (s > curS) { curS = s; curBest = m; }
          if (s > alpha) alpha = s;
        }
        bestM = curBest; bestS = curS; done = d;
        order.splice(order.indexOf(curBest), 1);
        order.unshift(curBest);
        if (Math.abs(curS) > MATE - 500) break; // found a mate
        if (o.ms && performance.now() > this.deadline - (o.ms * 0.45)) break; // next depth would not finish
      } catch (e) {
        if (!(e instanceof Stop)) throw e;
        // unwind the position to the root
        while (pos.stack.length > root) pos.unmake();
        break;
      }
    }
    return { move: uciOf(bestM), score: bestS, depth: done, nodes: this.nodes };
  }
}

// ======================================================================
// Eröffnungen (damit Bots nicht jede Partie gleich spielen)
// ======================================================================

const BOOK = [
  "e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6 e1g1",
  "e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6 d2d3",
  "e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f3d4 g8f6 b1c3",
  "e2e4 e7e5 g1f3 g8f6 f3e5 d7d6 e5f3 f6e4 d2d4",
  "e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 a7a6",
  "e2e4 c7c5 g1f3 b8c6 d2d4 c5d4 f3d4 g8f6 b1c3 e7e5",
  "e2e4 c7c5 b1c3 b8c6 g2g3 g7g6 f1g2 f8g7",
  "e2e4 e7e6 d2d4 d7d5 b1c3 g8f6 c1g5 f8e7",
  "e2e4 c7c6 d2d4 d7d5 b1c3 d5e4 c3e4 c8f5 e4g3 f5g6",
  "e2e4 d7d5 e4d5 d8d5 b1c3 d5a5 d2d4 g8f6",
  "d2d4 d7d5 c2c4 e7e6 b1c3 g8f6 c1g5 f8e7 e2e3 e8g8",
  "d2d4 d7d5 c2c4 c7c6 g1f3 g8f6 b1c3 d5c4",
  "d2d4 g8f6 c2c4 g7g6 b1c3 f8g7 e2e4 d7d6 g1f3 e8g8",
  "d2d4 g8f6 c2c4 e7e6 b1c3 f8b4 e2e3 e8g8",
  "d2d4 g8f6 c2c4 e7e6 g1f3 b7b6 g2g3 c8b7",
  "d2d4 d7d5 g1f3 g8f6 c1f4 e7e6 e2e3 c7c5",
  "c2c4 e7e5 b1c3 g8f6 g1f3 b8c6 g2g3",
  "c2c4 g8f6 b1c3 e7e6 e2e4 d7d5",
  "g1f3 d7d5 g2g3 g8f6 f1g2 g7g6 e1g1 f8g7",
  "e2e4 g7g6 d2d4 f8g7 b1c3 d7d6",
];

/** A random book move that continues the game so far, or "". */
export function bookMove(played: string[]): string {
  const key = played.join(" ");
  const opts = new Set<string>();
  for (const line of BOOK) {
    const l = line.split(" ");
    if (l.length > played.length && l.slice(0, played.length).join(" ") === key) opts.add(l[played.length]);
  }
  const arr = [...opts];
  return arr.length ? arr[Math.floor(Math.random() * arr.length)] : "";
}

/** Bot levels shown in the game. */
export const LEVELS: { id: number; de: string; en: string; elo: string; opts: SearchOpts; book: boolean }[] = [
  { id: 1, de: "Anfänger", en: "Beginner", elo: "~400", opts: { depth: 1, noise: 220, blunder: 0.25 }, book: false },
  { id: 2, de: "Leicht", en: "Easy", elo: "~800", opts: { depth: 2, noise: 90, blunder: 0.06 }, book: false },
  { id: 3, de: "Mittel", en: "Medium", elo: "~1200", opts: { depth: 3, noise: 30 }, book: true },
  { id: 4, de: "Stark", en: "Strong", elo: "~1600", opts: { ms: 900 }, book: true },
  { id: 5, de: "Meister", en: "Master", elo: "~1900", opts: { ms: 2600 }, book: true },
];

/** Plays the bot move for the game given as UCI moves. */
export function botMove(moves: string[], level: number, searcher = new Searcher()): SearchResult {
  const lv = LEVELS.find((l) => l.id === level) ?? LEVELS[2];
  if (lv.book) {
    const b = bookMove(moves);
    if (b) return { move: b, score: 0, depth: 0, nodes: 0 };
  }
  const pos = new Position();
  for (const u of moves) {
    const m = pos.findUci(u);
    if (!m) break;
    pos.make(m);
  }
  return searcher.search(pos, lv.opts);
}

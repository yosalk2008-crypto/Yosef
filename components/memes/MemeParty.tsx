"use client";

/**
 * Meme-Schmiede: online party game. Every round each player gets a meme template and writes the funniest text,
 * then everybody rates the other memes. Real players only (at least 3), connected over Supabase Realtime.
 * The host’s tab runs the game (timers, templates, points); its state is broadcast to everybody (newest version wins).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { RealtimeChannel } from "@supabase/supabase-js";
import Link from "@/components/Link";
import { cleanCode, isChessCode, isMemeCode, newMemeCode, realtime, tabId, validCode } from "@/lib/rt";
import { nameProblem } from "@/lib/leaderboard";
import { localHref, useLang, useT } from "@/lib/i18n";
import { TEMPLATES, TEMPLATE_BY_KEY, TOPICS } from "@/lib/memes/templates";
import { censor } from "@/lib/memes/censor";
import { showOutcome, storeName, storedName } from "@/components/schach/common";
import { MemeView, memeToPng } from "./MemeView";

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 12;
const VOTE_SECS = 12;
const RESULT_SECS = 9;
const MAX_LEN = 90;

type Mode = "normal" | "themen" | "gleich" | "entspannt";
type Cfg = { rounds: number; secs: number; mode: Mode; pub: boolean; solo?: boolean };
type Player = { name: string; score: number; at: number };
type Sub = { tpl: string; lines: string[] };
type Best = { author: string; name: string; tpl: string; lines: string[]; pts: number; round: number };
type MState = {
  v: number;
  by: string;
  code: string;
  host: string;
  cfg: Cfg;
  players: Record<string, Player>;
  phase: "lobby" | "write" | "vote" | "results" | "end";
  round: number;
  ends: number; // deadline of the current phase, host clock (ms)
  assign: Record<string, string>; // player → template key
  topic: number; // index into TOPICS, -1 = none
  done: string[]; // players who finished writing
  subs: Record<string, Sub>; // filled when voting starts
  order: string[]; // authors in voting order
  idx: number; // meme being voted on
  votes: Record<string, Record<string, number>>; // author → voter → 0..3
  roundPts: Record<string, number>;
  best: Best[];
  n: number; // game number in this room
};
type Member = { name: string; at: number };
type SubMsg = { id: string; round: number; tpl: string; lines: string[]; done: boolean };
type VoteMsg = { id: string; author: string; val: number };
type Relay = (event: "sub" | "vote", payload: SubMsg | VoteMsg) => void;

const newer = (a: MState, b: MState | null) => !b || a.v > b.v || (a.v === b.v && a.by > b.by);
const stKey = (code: string) => `kt:meme:st:${code}`;
const draftKey = (code: string) => `kt:meme:draft:${code}`;
const MODES: { id: Mode; de: string; en: string; dDe: string; dEn: string }[] = [
  { id: "normal", de: "Normal", en: "Normal", dDe: "Jeder bekommt eine zufällige Vorlage.", dEn: "Everyone gets a random template." },
  { id: "themen", de: "Themen", en: "Topics", dDe: "Jede Runde ein Thema, über das alle schreiben.", dEn: "Each round a topic everybody writes about." },
  { id: "gleich", de: "Gleiches Meme", en: "Same meme", dDe: "Alle bekommen dieselbe Vorlage. Wer ist am lustigsten?", dEn: "Everyone gets the same template. Who’s funniest?" },
  { id: "entspannt", de: "Entspannt", en: "Relaxed", dDe: "Ohne Punkte, nur Spaß.", dEn: "No points, just fun." },
];
const RATINGS: { v: number; emo: string; de: string; en: string }[] = [
  { v: 0, emo: "👎", de: "Nö", en: "Nope" },
  { v: 1, emo: "😐", de: "Geht so", en: "Meh" },
  { v: 2, emo: "😂", de: "Lustig", en: "Funny" },
  { v: 3, emo: "🔥", de: "Legendär", en: "Legendary" },
];

const shuffle = <T,>(a: T[]) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

function fresh(code: string, me: string, name: string, cfg: Cfg): MState {
  return {
    v: 1, by: me, code, host: me, cfg,
    players: { [me]: { name, score: 0, at: Date.now() } },
    phase: "lobby", round: 0, ends: 0, assign: {}, topic: -1, done: [], subs: {}, order: [], idx: 0, votes: {}, roundPts: {}, best: [], n: 1,
  };
}

// ======================================================================

export function MemeParty() {
  const params = useSearchParams();
  const code = cleanCode(params.get("code") || "");
  if (validCode(code) && isMemeCode(code)) return <Room key={code} code={code} />;
  return <Start initial={code} />;
}

// ---------------------------------------------------------------- start screen

function Start({ initial }: { initial: string }) {
  const t = useT();
  const lang = useLang();
  const router = useRouter();
  const [name, setName] = useState("");
  const [code, setCode] = useState(initial);
  const [err, setErr] = useState("");
  const [cfg, setCfg] = useState<Cfg>({ rounds: 5, secs: 90, mode: "normal", pub: true });
  useEffect(() => setName(storedName()), []);
  const problem = name.trim() ? nameProblem(name, lang) : t("Gib zuerst deinen Namen ein.", "Enter your name first.");

  const create = (solo = false) => {
    if (problem) return setErr(problem);
    storeName(name.trim());
    const c = newMemeCode();
    try {
      sessionStorage.setItem(`kt:meme:new:${c}`, JSON.stringify(solo ? { ...cfg, pub: false, solo: true } : cfg));
    } catch {}
    router.push(localHref(lang, `/memes?code=${c}`));
  };
  const join = () => {
    if (problem) return setErr(problem);
    const c = cleanCode(code);
    if (!validCode(c)) return setErr(t("Der Code hat 5 Zeichen, zum Beispiel MK7QX.", "The code has 5 characters, e.g. MK7QX."));
    storeName(name.trim());
    if (isChessCode(c)) return router.push(localHref(lang, `/schach?code=${c}`));
    if (!isMemeCode(c)) return router.push(localHref(lang, `/multiplayer?code=${c}`));
    router.push(localHref(lang, `/memes?code=${c}`));
  };

  const demo = useMemo(() => pick(["knoepfe", "gehirn", "ausfahrt", "niemand", "drei-uhr"]), []);
  const demoLines: Record<string, [string[], string[]]> = {
    knoepfe: [["Hausaufgaben machen", "Noch eine Runde zocken", "Ich um 21:59"], ["Do homework", "One more round", "Me at 9:59 pm"]],
    gehirn: [["Lernen", "Zusammenfassung lesen", "Den Klassenstreber fragen", "Hoffen, dass der Lehrer krank ist"], ["Studying", "Reading the summary", "Asking the class nerd", "Hoping the teacher is ill"]],
    ausfahrt: [["Früh schlafen gehen", "Nur noch ein Video", "Ich um Mitternacht"], ["Go to bed early", "Just one more video", "Me at midnight"]],
    niemand: [["Ich: *singt laut im Bus*", "Wenn die Kopfhörer gar nicht verbunden sind"], ["Me: *sings loudly on the bus*", "When the headphones aren’t even connected"]],
    "drei-uhr": [["Was, wenn Fische Durst haben?", "Ich, der um 6 aufstehen muss"], ["What if fish get thirsty?", "Me, who has to get up at 6"]],
  };

  return (
    <div className="mx-auto max-w-4xl px-4 pb-16 pt-6 sm:pt-10">
      <div className="grid items-center gap-8 md:grid-cols-[1.1fr_1fr]">
        <div>
          <h1 className="text-[34px] font-semibold leading-tight sm:text-[46px]">{t("Meme-Schmiede", "Meme Forge")}</h1>
          <p className="mt-3 text-lg text-muted">
            {t(
              "Das Party-Spiel für Freunde: Jeder bekommt eine Meme-Vorlage und schreibt den lustigsten Text dazu. Dann bewertet ihr gegenseitig eure Memes. Die meisten Punkte gewinnen.",
              "The party game for friends: everyone gets a meme template and writes the funniest caption. Then you rate each other’s memes. Most points wins."
            )}
          </p>
          <p className="mt-2 text-[15px] font-semibold text-muted">{t(`Ab ${MIN_PLAYERS} Spielern, bis ${MAX_PLAYERS}. Nur echte Leute, keine Bots.`, `${MIN_PLAYERS} to ${MAX_PLAYERS} players. Real people only, no bots.`)}</p>
        </div>
        <div className="mx-auto w-full max-w-sm -rotate-2">
          <MemeView tpl={demo} lines={demoLines[demo][lang === "en" ? 1 : 0]} />
        </div>
      </div>

      <label className="mt-8 block max-w-sm">
        <span className="mb-1.5 block font-display text-lg font-semibold">{t("Dein Name", "Your name")}</span>
        <input className="input" value={name} maxLength={20} autoComplete="nickname" placeholder={t("z. B. Sam", "e.g. Sam")} onChange={(e) => { setName(e.target.value); setErr(""); }} />
      </label>

      <div className="mt-6 grid gap-5 md:grid-cols-2">
        <div className="card flex flex-col p-5">
          <h2 className="text-xl font-semibold">{t("Spiel erstellen", "Create a game")}</h2>
          <p className="mt-1 text-[15px] text-muted">{t("Du bist der Admin und schickst deinen Freunden den Code.", "You’re the admin and send your friends the code.")}</p>
          <span className="mt-4 font-display font-semibold">{t("Modus", "Mode")}</span>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {MODES.map((m) => (
              <button key={m.id} type="button" onClick={() => setCfg({ ...cfg, mode: m.id })} className={`rounded-2xl border-[3px] px-3 py-2 text-left ${cfg.mode === m.id ? "border-ink bg-[#ffe8a3]" : "border-transparent bg-paper"}`}>
                <span className="block font-display font-semibold">{t(m.de, m.en)}</span>
                <span className="block text-[13px] leading-snug text-muted">{t(m.dDe, m.dEn)}</span>
              </button>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-3">
            <Choice label={t("Runden", "Rounds")} value={cfg.rounds} options={[3, 5, 7]} onPick={(rounds) => setCfg({ ...cfg, rounds })} fmt={(x) => String(x)} />
            <Choice label={t("Zeit zum Schreiben", "Writing time")} value={cfg.secs} options={[60, 90, 120]} onPick={(secs) => setCfg({ ...cfg, secs })} fmt={(x) => `${x} s`} />
          </div>
          <label className="mt-4 flex items-center gap-2 font-semibold">
            <input type="checkbox" className="h-5 w-5 accent-ink" checked={cfg.pub} onChange={(e) => setCfg({ ...cfg, pub: e.target.checked })} />
            {t("In „Offene Server“ zeigen, damit andere beitreten können", "Show in “Open servers” so others can join")}
          </label>
          <button type="button" className="btn-primary mt-5" onClick={() => create()}>
            {t("Spiel erstellen", "Create game")}
          </button>
          <button type="button" className="mt-3 text-[15px] font-semibold text-muted underline" onClick={() => create(true)}>
            {t("Erst mal alleine ausprobieren", "Try it alone first")}
          </button>
        </div>
        <div className="card flex flex-col p-5">
          <h2 className="text-xl font-semibold">{t("Beitreten", "Join")}</h2>
          <p className="mt-1 text-[15px] text-muted">{t("Gib den Code ein, den du bekommen hast.", "Enter the code you were given.")}</p>
          <input className="input mt-4 font-display text-2xl uppercase tracking-[0.2em]" value={code} maxLength={5} placeholder="MK7QX" onChange={(e) => { setCode(cleanCode(e.target.value)); setErr(""); }} onKeyDown={(e) => e.key === "Enter" && join()} />
          <button type="button" className="btn-primary mt-4" onClick={join}>
            {t("Beitreten", "Join")}
          </button>
          <p className="mt-auto pt-5 text-[15px] text-muted">
            {t("Offene Spiele anderer findest du unter ", "Find other people’s open games in ")}
            <Link href="/multiplayer" className="font-semibold text-ink underline">{t("Mit Freunden spielen", "Play with friends")}</Link>.
          </p>
        </div>
      </div>
      {err && <p className="mt-4 font-semibold text-bad" role="alert">{err}</p>}

      <h2 className="mt-12 text-2xl font-semibold">{t("So geht’s", "How it works")}</h2>
      <ol className="mt-3 grid gap-3 sm:grid-cols-3">
        {[
          [t("Schreiben", "Write"), t("Du bekommst eine Vorlage und füllst die Textfelder. Passt sie dir nicht, darfst du einmal pro Runde neu würfeln.", "You get a template and fill in the text boxes. Don’t like it? Reroll once per round.")],
          [t("Bewerten", "Rate"), t("Alle Memes kommen nacheinander. Du gibst 👎, 😐, 😂 oder 🔥. Dein eigenes bewertest du nicht.", "The memes come one by one. You give 👎, 😐, 😂 or 🔥. You don’t rate your own.")],
          [t("Gewinnen", "Win"), t("🔥 bringt 3 Punkte, 😂 zwei, 😐 einen. Nach der letzten Runde gibt’s das Podium und die besten Memes zum Speichern.", "🔥 is worth 3 points, 😂 two, 😐 one. After the last round there’s a podium and the best memes to save.")],
        ].map(([h, d]) => (
          <li key={h} className="card p-4">
            <span className="font-display text-lg font-semibold">{h}</span>
            <p className="mt-1 text-[15px] text-muted">{d}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Choice<T extends number>({ label, value, options, onPick, fmt }: { label: string; value: T; options: T[]; onPick: (v: T) => void; fmt: (v: T) => string }) {
  return (
    <div>
      <span className="font-display font-semibold">{label}</span>
      <div className="mt-1.5 flex gap-1.5">
        {options.map((o) => (
          <button key={o} type="button" onClick={() => onPick(o)} className={`chip ${o === value ? "!bg-ink !text-white" : ""}`}>
            {fmt(o)}
          </button>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- room

function Room({ code }: { code: string }) {
  const t = useT();
  const lang = useLang();
  const router = useRouter();
  const [me, setMe] = useState("");
  const [name, setName] = useState("");
  const [nameIn, setNameIn] = useState("");
  const [nameErr, setNameErr] = useState("");
  const [st, setSt] = useState<MState | null>(null);
  const [members, setMembers] = useState<Record<string, Member>>({});
  const [connected, setConnected] = useState(false);
  const [lost, setLost] = useState(false);
  const [, setTick] = useState(0);
  const stRef = useRef<MState | null>(null);
  const chan = useRef<RealtimeChannel | null>(null);
  const skew = useRef(0); // host clock − my clock
  const joinedAt = useRef(Date.now());
  const drafts = useRef<Record<string, Sub & { done: boolean }>>({}); // host only: what players are writing
  const membersRef = useRef(members);
  membersRef.current = members;

  // who am I, and is there a game in this tab already?
  useEffect(() => {
    const id = tabId();
    setMe(id);
    const n = storedName();
    setNameIn(n);
    if (n && !nameProblem(n, lang)) setName(n);
    try {
      const saved = sessionStorage.getItem(stKey(code));
      const cfg = sessionStorage.getItem(`kt:meme:new:${code}`);
      if (saved) {
        stRef.current = JSON.parse(saved);
        setSt(stRef.current);
      } else if (cfg && n) {
        stRef.current = fresh(code, id, n.trim(), JSON.parse(cfg));
        setSt(stRef.current);
        sessionStorage.setItem(stKey(code), JSON.stringify(stRef.current));
      }
    } catch {}
  }, [code]); // eslint-disable-line react-hooks/exhaustive-deps

  const send = useCallback((s: MState) => {
    void chan.current?.send({ type: "broadcast", event: "st", payload: { s, t: Date.now() } });
  }, []);
  const accept = useCallback(
    (s: MState, sentAt?: number) => {
      if (sentAt && s.host === s.by) skew.current = sentAt - Date.now();
      if (!newer(s, stRef.current)) return false;
      stRef.current = s;
      setSt(s);
      try {
        sessionStorage.setItem(stKey(code), JSON.stringify(s));
      } catch {}
      return true;
    },
    [code]
  );
  const commit = useCallback(
    (f: (s: MState) => Partial<MState> | null) => {
      const cur = stRef.current;
      if (!cur) return;
      const p = f(cur);
      if (!p) return;
      const next = { ...cur, ...p, v: cur.v + 1, by: me };
      if (accept(next)) send(next);
    },
    [me, accept, send]
  );
  const hostNow = () => Date.now() + (stRef.current?.host === me ? 0 : skew.current);

  // host: a player’s draft or vote (from the channel, or from my own tab)
  const onSub = useRef<(p: SubMsg) => void>(() => {});
  onSub.current = (payload) => {
    const s = stRef.current;
    if (!s || s.host !== me || s.phase !== "write" || payload.round !== s.round || !s.assign[payload.id]) return;
    drafts.current[payload.id] = { tpl: payload.tpl, lines: (payload.lines || []).slice(0, 4).map((l) => String(l || "").slice(0, MAX_LEN)), done: !!payload.done };
    const isDone = !!payload.done;
    if (isDone !== s.done.includes(payload.id)) commit((x) => ({ done: isDone ? [...x.done, payload.id] : x.done.filter((d) => d !== payload.id) }));
  };
  const onVote = useRef<(p: VoteMsg) => void>(() => {});
  onVote.current = (payload) => {
    const s = stRef.current;
    if (!s || s.host !== me || s.phase !== "vote") return;
    const author = s.order[s.idx];
    if (payload.author !== author || (payload.id === author && !s.cfg.solo) || !s.players[payload.id]) return;
    const val = Math.max(0, Math.min(3, Math.round(payload.val)));
    if ((s.votes[author] || {})[payload.id] === val) return;
    commit((x) => ({ votes: { ...x.votes, [author]: { ...(x.votes[author] || {}), [payload.id]: val } } }));
  };
  const relay = useCallback((event: "sub" | "vote", payload: SubMsg | VoteMsg) => {
    if (stRef.current?.host === me) (event === "sub" ? onSub.current(payload as SubMsg) : onVote.current(payload as VoteMsg));
    else void chan.current?.send({ type: "broadcast", event, payload });
  }, [me]);

  // realtime channel
  useEffect(() => {
    if (!me || !name) return;
    const c = realtime().channel(`kt:meme:${code}`, { config: { broadcast: { self: false }, presence: { key: me } } });
    chan.current = c;
    c.on("broadcast", { event: "st" }, ({ payload }) => accept(payload.s as MState, payload.t));
    c.on("broadcast", { event: "hello" }, () => stRef.current && send(stRef.current));
    c.on("broadcast", { event: "sub" }, ({ payload }) => onSub.current(payload));
    c.on("broadcast", { event: "vote" }, ({ payload }) => onVote.current(payload));
    c.on("presence", { event: "sync" }, () => {
      const raw = c.presenceState<Member>();
      const m: Record<string, Member> = {};
      for (const k in raw) if (raw[k][0]) m[k] = raw[k][0];
      setMembers(m);
    });
    c.subscribe((s) => {
      if (s !== "SUBSCRIBED") return;
      setConnected(true);
      void c.track({ name, at: joinedAt.current });
      void c.send({ type: "broadcast", event: "hello", payload: {} });
      if (stRef.current) send(stRef.current);
    });
    return () => {
      chan.current = null;
      setConnected(false);
      realtime().removeChannel(c);
    };
  }, [me, name, code, accept, send]);

  // nobody answered: the game does not exist (any more)
  useEffect(() => {
    if (!name || st) return;
    const id = setTimeout(() => !stRef.current && setLost(true), 8000);
    return () => clearTimeout(id);
  }, [name, st]);

  // clock for timers
  useEffect(() => {
    if (!st || st.phase === "lobby" || st.phase === "end") return;
    const id = setInterval(() => setTick((x) => x + 1), 250);
    return () => clearInterval(id);
  }, [st?.phase]); // eslint-disable-line react-hooks/exhaustive-deps

  const isHost = !!st && st.host === me;
  const present = useMemo(() => Object.keys(members), [members]);

  // host: add people who joined to the player list (and keep their name current)
  useEffect(() => {
    if (!st || !isHost) return;
    const add: Record<string, Player> = {};
    for (const [id, m] of Object.entries(members)) {
      const p = st.players[id];
      if (!p) {
        if (Object.keys(st.players).length + Object.keys(add).length >= MAX_PLAYERS) continue;
        add[id] = { name: m.name.slice(0, 20), score: 0, at: m.at };
      } else if (p.name !== m.name) add[id] = { ...p, name: m.name.slice(0, 20) };
    }
    if (Object.keys(add).length) commit((s) => ({ players: { ...s.players, ...add } }));
  }, [members, isHost, st, commit]);

  // host gone for a while: the player who joined first takes over
  useEffect(() => {
    if (!st || isHost || !connected || !present.length || members[st.host]) return;
    const id = setTimeout(() => {
      const s = stRef.current;
      const m = membersRef.current;
      if (!s || m[s.host]) return;
      const next = Object.entries(m).sort((a, b) => a[1].at - b[1].at || (a[0] < b[0] ? -1 : 1))[0];
      if (next && next[0] === me) {
        drafts.current = {};
        commit(() => ({ host: me, ...(s.phase === "write" ? { done: [] } : {}) }));
      }
    }, 5000);
    return () => clearTimeout(id);
  }, [st, isHost, connected, present, members, me, commit]);

  // ---------------- host game logic ----------------

  const startRound = useCallback(
    (s: MState, round: number): Partial<MState> => {
      const ids = Object.keys(s.players).filter((id) => membersRef.current[id]);
      const assign: Record<string, string> = {};
      if (s.cfg.mode === "gleich") {
        const k = pick(TEMPLATES).key;
        ids.forEach((id) => (assign[id] = k));
      } else {
        let pool = shuffle(TEMPLATES.map((x) => x.key));
        ids.forEach((id) => {
          if (!pool.length) pool = shuffle(TEMPLATES.map((x) => x.key));
          assign[id] = pool.pop()!;
        });
      }
      drafts.current = {};
      return {
        phase: "write",
        round,
        ends: Date.now() + s.cfg.secs * 1000,
        assign,
        topic: s.cfg.mode === "themen" ? Math.floor(Math.random() * TOPICS.length) : -1,
        done: [],
        subs: {},
        order: [],
        idx: 0,
        votes: {},
        roundPts: {},
      };
    },
    []
  );

  const startVoting = useCallback((s: MState): Partial<MState> => {
    const subs: Record<string, Sub> = {};
    for (const [id, d] of Object.entries(drafts.current)) {
      const lines = d.lines.map((l) => censor(l.trim()));
      if (lines.some((l) => l) && TEMPLATE_BY_KEY[d.tpl]) subs[id] = { tpl: d.tpl, lines };
    }
    const order = shuffle(Object.keys(subs));
    if (!order.length) return { phase: "results", ends: Date.now() + RESULT_SECS * 1000, subs: {}, order: [], roundPts: {} };
    return { phase: "vote", subs, order, idx: 0, votes: {}, ends: Date.now() + VOTE_SECS * 1000 };
  }, []);

  const finishVoting = useCallback((s: MState): Partial<MState> => {
    const roundPts: Record<string, number> = {};
    for (const a of s.order) roundPts[a] = Object.values(s.votes[a] || {}).reduce((x, y) => x + y, 0);
    const players = { ...s.players };
    if (s.cfg.mode !== "entspannt") for (const [a, p] of Object.entries(roundPts)) if (players[a]) players[a] = { ...players[a], score: players[a].score + p };
    const top = [...s.order].sort((a, b) => roundPts[b] - roundPts[a])[0];
    const best = top ? [...s.best, { author: top, name: s.players[top]?.name || "?", tpl: s.subs[top].tpl, lines: s.subs[top].lines, pts: roundPts[top], round: s.round }] : s.best;
    return { phase: "results", roundPts, players, best, ends: Date.now() + RESULT_SECS * 1000 };
  }, []);

  useEffect(() => {
    if (!st || !isHost) return;
    const now = Date.now();
    const active = Object.keys(st.players).filter((id) => members[id]);
    let wait = st.ends - now;
    let step: (() => void) | null = null;
    if (st.phase === "write") {
      const writers = Object.keys(st.assign).filter((id) => members[id]);
      const allDone = writers.length > 0 && writers.every((id) => st.done.includes(id));
      if (allDone) wait = Math.min(wait, 1200);
      // a little grace after the deadline for the last keystrokes to arrive
      step = () => commit((s) => (s.phase === "write" && s.round === st.round ? startVoting(s) : null));
      if (!allDone) wait += 1500;
    } else if (st.phase === "vote") {
      const author = st.order[st.idx];
      const voters = st.cfg.solo ? active : active.filter((id) => id !== author);
      const allVoted = voters.length > 0 && voters.every((id) => (st.votes[author] || {})[id] !== undefined);
      if (allVoted) wait = Math.min(wait, 1500);
      step = () =>
        commit((s) => {
          if (s.phase !== "vote" || s.idx !== st.idx || s.round !== st.round) return null;
          if (s.idx + 1 < s.order.length) return { idx: s.idx + 1, ends: Date.now() + VOTE_SECS * 1000 };
          return finishVoting(s);
        });
    } else if (st.phase === "results") {
      step = () =>
        commit((s) => {
          if (s.phase !== "results" || s.round !== st.round) return null;
          if (s.round >= s.cfg.rounds || Object.keys(s.players).filter((id) => membersRef.current[id]).length < (s.cfg.solo ? 1 : 2)) return { phase: "end", ends: 0 };
          return startRound(s, s.round + 1);
        });
    }
    if (!step) return;
    const id = setTimeout(step, Math.max(0, wait));
    return () => clearTimeout(id);
  }, [st, isHost, members, commit, startRound, startVoting, finishVoting]);

  // public games are listed in the multiplayer lobby
  const playerCount = st ? Object.keys(st.players).filter((id) => members[id]).length : 0;
  const lobbyOn = !!st && isHost && st.cfg.pub && st.phase !== "end" && playerCount < MAX_PLAYERS;
  useEffect(() => {
    if (!lobbyOn || !st) return;
    const c = realtime().channel("kt:lobby", { config: { presence: { key: code } } });
    c.on("presence", { event: "sync" }, () => {});
    c.subscribe((s) => s === "SUBSCRIBED" && c.track({ code, title: name, game: "meme", players: Math.max(1, playerCount), phase: st.phase === "lobby" ? "lobby" : "playing" }));
    return () => {
      realtime().removeChannel(c);
    };
  }, [lobbyOn, code, name, playerCount, st?.phase]); // eslint-disable-line react-hooks/exhaustive-deps

  // winner animation once per game
  useEffect(() => {
    if (st?.phase !== "end" || st.cfg.mode === "entspannt") return;
    const k = `kt:meme:shown:${code}:${st.n}`;
    try {
      if (sessionStorage.getItem(k)) return;
      sessionStorage.setItem(k, "1");
    } catch {}
    const rank = Object.entries(st.players).sort((a, b) => b[1].score - a[1].score);
    if (!rank.length || rank[0][1].score === 0) return;
    const won = rank[0][0] === me;
    showOutcome({ win: won, title: won ? t("Du hast gewonnen!", "You won!") : t(`${rank[0][1].name} gewinnt!`, `${rank[0][1].name} wins!`), sub: `${rank[0][1].score} ${t("Punkte", "points")}` });
  }, [st?.phase, st?.n]); // eslint-disable-line react-hooks/exhaustive-deps

  const leave = () => {
    try {
      sessionStorage.removeItem(stKey(code));
      sessionStorage.removeItem(`kt:meme:new:${code}`);
      sessionStorage.removeItem(draftKey(code));
    } catch {}
    router.push(localHref(lang, "/memes"));
  };

  // ---------------- views ----------------

  const submitName = () => {
    const p = nameIn.trim() ? nameProblem(nameIn, lang) : t("Gib zuerst deinen Namen ein.", "Enter your name first.");
    if (p) return setNameErr(p);
    storeName(nameIn.trim());
    setName(nameIn.trim());
  };

  if (!me) return <div className="min-h-[60vh]" aria-busy="true" />;

  if (!name)
    return (
      <div className="mx-auto max-w-xl px-4 pb-16 pt-8 sm:pt-12">
        <h1 className="text-[32px] font-semibold leading-tight sm:text-[40px]">{t("Meme-Schmiede", "Meme Forge")}</h1>
        <p className="mt-2 text-lg text-muted">
          {t("Du wurdest zum Spiel", "You’ve been invited to game")} <strong className="font-display text-ink">{code}</strong>
          {t(" eingeladen. Gib deinen Namen ein.", ". Enter your name.")}
        </p>
        <label className="mt-6 block">
          <span className="mb-1.5 block font-display text-lg font-semibold">{t("Dein Name", "Your name")}</span>
          <input className="input" value={nameIn} maxLength={20} autoComplete="nickname" placeholder={t("z. B. Sam", "e.g. Sam")} onChange={(e) => { setNameIn(e.target.value); setNameErr(""); }} onKeyDown={(e) => e.key === "Enter" && submitName()} />
        </label>
        <button type="button" className="btn-primary mt-4" onClick={submitName}>
          {t("Mitspielen", "Join the game")}
        </button>
        {nameErr && <p className="mt-3 font-semibold text-bad" role="alert">{nameErr}</p>}
      </div>
    );

  if (!st)
    return (
      <div className="mx-auto max-w-xl px-4 pb-16 pt-12 text-center">
        {lost ? (
          <>
            <h1 className="text-3xl font-semibold">{t("Spiel nicht gefunden", "Game not found")}</h1>
            <p className="mt-2 text-muted">{t(`Unter dem Code ${code} läuft gerade kein Spiel. Vielleicht ist der Admin schon weg.`, `No game is running under code ${code}. Maybe the admin already left.`)}</p>
            <Link href="/memes" className="btn-primary mt-6 inline-flex">{t("Neues Spiel", "New game")}</Link>
          </>
        ) : (
          <p className="text-lg font-semibold text-muted">{t("Verbinde …", "Connecting …")}</p>
        )}
      </div>
    );

  const left = Math.max(0, Math.ceil((st.ends - hostNow()) / 1000));
  const players = Object.entries(st.players).filter(([id]) => members[id] || st.phase !== "lobby");
  const scoreList = [...players].sort((a, b) => b[1].score - a[1].score);
  const inGame = !!st.players[me];

  return (
    <div className="mx-auto max-w-5xl px-4 pb-16 pt-5 sm:pt-8">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold sm:text-3xl">{t("Meme-Schmiede", "Meme Forge")}</h1>
        <span className="chip font-display tracking-widest">{code}</span>
        {st.phase !== "lobby" && st.phase !== "end" && (
          <span className="font-display font-semibold text-muted">
            {t("Runde", "Round")} {st.round}/{st.cfg.rounds}
          </span>
        )}
        <button type="button" className="btn-ghost ml-auto !px-4 !py-1.5 text-[15px]" onClick={leave}>
          {t("Verlassen", "Leave")}
        </button>
      </div>

      {!members[st.host] && st.phase !== "end" && connected && present.length > 0 && (
        <p className="mb-3 rounded-2xl bg-[#ffe8a3] px-4 py-2 font-semibold">{t("Der Admin ist weg. Gleich übernimmt jemand anderes …", "The admin left. Someone else takes over in a moment …")}</p>
      )}

      {st.phase === "lobby" && <Lobby st={st} me={me} members={members} isHost={isHost} commit={commit} startRound={startRound} />}
      {st.phase === "write" && (inGame && st.assign[me] ? <Write key={`${st.n}:${st.round}`} st={st} me={me} left={left} relay={relay} code={code} /> : <Watching st={st} left={left} members={members} />)}
      {st.phase === "vote" && <Vote st={st} me={me} left={left} relay={relay} members={members} />}
      {st.phase === "results" && <Results st={st} me={me} left={left} />}
      {st.phase === "end" && <End st={st} me={me} isHost={isHost} commit={commit} />}

      {st.phase !== "lobby" && st.phase !== "end" && (
        <div className="mt-8 flex flex-wrap gap-2">
          {scoreList.map(([id, p]) => (
            <span key={id} className={`rounded-full px-3 py-1 text-[15px] font-semibold ${id === me ? "bg-ink text-white" : "bg-white"} ${members[id] ? "" : "opacity-40"}`}>
              {p.name}
              {st.cfg.mode !== "entspannt" && <span className="ml-1.5 font-display">{p.score}</span>}
              {st.phase === "write" && st.done.includes(id) && " ✓"}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

type Commit = (f: (s: MState) => Partial<MState> | null) => void;

// ---------------------------------------------------------------- lobby

function Lobby({ st, me, members, isHost, commit, startRound }: { st: MState; me: string; members: Record<string, Member>; isHost: boolean; commit: Commit; startRound: (s: MState, r: number) => Partial<MState> }) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  const list = Object.entries(st.players).filter(([id]) => members[id]);
  const need = st.cfg.solo ? 1 : MIN_PLAYERS;
  const enough = list.length >= need;
  const mode = MODES.find((m) => m.id === st.cfg.mode)!;
  const link = typeof window !== "undefined" ? `${location.origin}${location.pathname}?code=${st.code}` : "";
  const copy = () => {
    void navigator.clipboard?.writeText(link).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };
  const share = () => {
    const nav = navigator as Navigator & { share?: (d: object) => Promise<void> };
    if (nav.share) void nav.share({ title: "Meme-Schmiede", text: t(`Komm in mein Meme-Spiel! Code ${st.code}`, `Join my meme game! Code ${st.code}`), url: link }).catch(() => {});
    else copy();
  };
  return (
    <div className="grid gap-5 md:grid-cols-[1fr_1.1fr]">
      <div className="card p-5">
        <h2 className="text-xl font-semibold">{t("Freunde einladen", "Invite friends")}</h2>
        <p className="mt-1 text-[15px] text-muted">{t("Schick ihnen den Code oder den Link.", "Send them the code or the link.")}</p>
        <div className="mt-4 rounded-2xl bg-paper py-4 text-center font-display text-5xl font-bold tracking-[0.2em]">{st.code}</div>
        <div className="mt-3 flex gap-2">
          <button type="button" className="btn-ghost flex-1" onClick={copy}>{copied ? t("Kopiert!", "Copied!") : t("Link kopieren", "Copy link")}</button>
          <button type="button" className="btn-ghost flex-1" onClick={share}>{t("Teilen", "Share")}</button>
        </div>
        <div className="mt-5 rounded-2xl bg-paper p-4 text-[15px]">
          <p><strong className="font-display">{t(mode.de, mode.en)}</strong> · {st.cfg.rounds} {t("Runden", "rounds")} · {st.cfg.secs} s</p>
          <p className="mt-1 text-muted">{t(mode.dDe, mode.dEn)}</p>
          {isHost && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {MODES.map((m) => (
                <button key={m.id} type="button" className={`chip ${m.id === st.cfg.mode ? "!bg-ink !text-white" : ""}`} onClick={() => commit((s) => ({ cfg: { ...s.cfg, mode: m.id } }))}>
                  {t(m.de, m.en)}
                </button>
              ))}
              {[3, 5, 7].map((r) => (
                <button key={r} type="button" className={`chip ${r === st.cfg.rounds ? "!bg-ink !text-white" : ""}`} onClick={() => commit((s) => ({ cfg: { ...s.cfg, rounds: r } }))}>
                  {r} {t("Runden", "rounds")}
                </button>
              ))}
              {[60, 90, 120].map((x) => (
                <button key={x} type="button" className={`chip ${x === st.cfg.secs ? "!bg-ink !text-white" : ""}`} onClick={() => commit((s) => ({ cfg: { ...s.cfg, secs: x } }))}>
                  {x} s
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="card flex flex-col p-5">
        <h2 className="text-xl font-semibold">
          {t("Spieler", "Players")} <span className="text-muted">{list.length}/{MAX_PLAYERS}</span>
        </h2>
        <ul className="mt-3 grid grid-cols-2 gap-2">
          {list.map(([id, p]) => (
            <li key={id} className="flex items-center gap-2 rounded-2xl bg-paper px-3 py-2 font-semibold">
              <span className="truncate">{p.name}</span>
              {id === st.host && <span className="text-[13px]" title={t("Admin", "Admin")}>👑</span>}
              {id === me && <span className="ml-auto text-[13px] text-muted">{t("du", "you")}</span>}
            </li>
          ))}
          {Array.from({ length: Math.max(0, need - list.length) }, (_, i) => (
            <li key={`e${i}`} className="rounded-2xl border-[3px] border-dashed border-[#d9d2c5] px-3 py-2 text-muted">{t("wartet …", "waiting …")}</li>
          ))}
        </ul>
        <div className="mt-auto pt-5">
          {isHost ? (
            <>
              <button type="button" className="btn-primary w-full" disabled={!enough} onClick={() => commit((s) => ({ ...startRound(s, 1), players: Object.fromEntries(Object.entries(s.players).map(([id, p]) => [id, { ...p, score: 0 }])), best: [] }))}>
                {t("Spiel starten", "Start game")}
              </button>
              {!enough && <p className="mt-2 text-center text-[15px] font-semibold text-muted">{t(`Noch ${need - list.length} Spieler, dann geht’s los.`, `${need - list.length} more player(s) needed.`)}</p>}
            </>
          ) : (
            <p className="text-center font-semibold text-muted">{t("Der Admin startet das Spiel.", "The admin starts the game.")}</p>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- write

function Timer({ left, total }: { left: number; total: number }) {
  const pct = Math.max(0, Math.min(100, (left / total) * 100));
  return (
    <div className="flex items-center gap-3">
      <div className="h-3 flex-1 overflow-hidden rounded-full bg-white">
        <div className="h-full rounded-full transition-[width] duration-300" style={{ width: `${pct}%`, background: left <= 10 ? "#d6453d" : "#2c2a35" }} />
      </div>
      <span className={`w-10 text-right font-display text-xl font-bold ${left <= 10 ? "text-bad" : ""}`}>{left}</span>
    </div>
  );
}

function Write({ st, me, left, relay, code }: { st: MState; me: string; left: number; relay: Relay; code: string }) {
  const t = useT();
  const restored = useMemo(() => {
    try {
      const d = JSON.parse(sessionStorage.getItem(draftKey(code)) || "null");
      if (d && d.round === st.round && d.n === st.n) return d as { tpl: string; lines: string[]; rerolled: boolean; done: boolean };
    } catch {}
    return null;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [tpl, setTpl] = useState(restored?.tpl || st.assign[me]);
  const [lines, setLines] = useState<string[]>(restored?.lines || []);
  const [rerolled, setRerolled] = useState(!!restored?.rerolled);
  const [done, setDone] = useState(!!restored?.done);
  const T = TEMPLATE_BY_KEY[tpl] || TEMPLATES[0];

  // send my draft to the host (a moment after typing stops, at once when done, and again when the host changes)
  const payload = useRef({ tpl, lines, done });
  payload.current = { tpl, lines, done };
  const push = useCallback(() => {
    relay("sub", { id: me, round: st.round, ...payload.current });
    try {
      sessionStorage.setItem(draftKey(code), JSON.stringify({ ...payload.current, rerolled, round: st.round, n: st.n }));
    } catch {}
  }, [relay, me, st.round, st.n, code, rerolled]);
  useEffect(() => {
    const id = setTimeout(push, done ? 0 : 700);
    return () => clearTimeout(id);
  }, [tpl, lines, done, push]);
  useEffect(() => {
    const id = setTimeout(push, 400);
    return () => clearTimeout(id);
  }, [st.host]); // eslint-disable-line react-hooks/exhaustive-deps
  // last call shortly before the deadline
  useEffect(() => {
    if (left === 1) push();
  }, [left, push]);

  const reroll = () => {
    const others = TEMPLATES.filter((x) => x.key !== tpl);
    setTpl(pick(others).key);
    setLines([]);
    setRerolled(true);
  };
  const filled = lines.some((l) => l && l.trim());
  const topic = st.topic >= 0 ? TOPICS[st.topic] : null;

  return (
    <div>
      <Timer left={left} total={st.cfg.secs} />
      {topic && (
        <p className="mt-4 text-center font-display text-2xl font-semibold">
          {t("Thema:", "Topic:")} <span className="rounded-xl bg-[#ffe8a3] px-2">{t(topic[0], topic[1])}</span>
        </p>
      )}
      <div className="mt-4 grid items-start gap-5 md:grid-cols-[1.15fr_1fr]">
        <div className="mx-auto w-full max-w-lg">
          <MemeView tpl={T} lines={lines} showHints />
          <p className="mt-2 text-center text-[13px] font-semibold text-muted">{t(T.name[0], T.name[1])}</p>
        </div>
        <div>
          {T.slots.map((s, i) => (
            <label key={`${tpl}:${i}`} className="mb-3 block">
              <span className="mb-1 block text-[14px] font-bold text-muted">{t(s.ph[0], s.ph[1])}</span>
              <textarea
                className="input min-h-[52px] resize-none !py-2"
                rows={2}
                maxLength={MAX_LEN}
                disabled={done}
                value={lines[i] || ""}
                placeholder={t("Dein Text …", "Your text …")}
                onChange={(e) => {
                  const next = [...lines];
                  next[i] = e.target.value.replace(/\n/g, " ");
                  setLines(next);
                }}
              />
            </label>
          ))}
          <div className="flex flex-wrap gap-2">
            {done ? (
              <button type="button" className="btn-ghost flex-1" onClick={() => setDone(false)}>
                {t("Doch noch ändern", "Edit again")}
              </button>
            ) : (
              <button type="button" className="btn-primary flex-1" disabled={!filled} onClick={() => setDone(true)}>
                {t("Fertig", "Done")}
              </button>
            )}
            {st.cfg.mode !== "gleich" && !done && (
              <button type="button" className="btn-ghost" disabled={rerolled} onClick={reroll} title={t("Einmal pro Runde", "Once per round")}>
                🎲 {rerolled ? t("Schon gewürfelt", "Rerolled") : t("Andere Vorlage", "Other template")}
              </button>
            )}
          </div>
          {done && <p className="mt-3 font-semibold text-muted">{t("Warte auf die anderen …", "Waiting for the others …")}</p>}
        </div>
      </div>
    </div>
  );
}

function Watching({ st, left, members }: { st: MState; left: number; members: Record<string, Member> }) {
  const t = useT();
  const writers = Object.keys(st.assign).filter((id) => members[id]);
  return (
    <div>
      <Timer left={left} total={st.cfg.secs} />
      <div className="card mt-5 p-6 text-center">
        <p className="font-display text-2xl font-semibold">{t("Die anderen schreiben gerade …", "The others are writing …")}</p>
        <p className="mt-2 text-muted">{t("Du bist ab der nächsten Runde dabei.", "You’re in from the next round.")} {st.done.length}/{writers.length} {t("fertig", "done")}</p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- vote

function Vote({ st, me, left, relay, members }: { st: MState; me: string; left: number; relay: Relay; members: Record<string, Member> }) {
  const t = useT();
  const author = st.order[st.idx];
  const sub = st.subs[author];
  const mine = author === me;
  const myVote = (st.votes[author] || {})[me];
  const [picked, setPicked] = useState<number | undefined>(undefined);
  useEffect(() => setPicked(undefined), [author]);
  const shown = myVote ?? picked;
  const voters = Object.keys(st.players).filter((id) => members[id] && (st.cfg.solo || id !== author));
  const count = Object.keys(st.votes[author] || {}).length;
  const vote = (v: number) => {
    setPicked(v);
    relay("vote", { id: me, author, val: v });
  };
  // resend if the host has not counted it yet (lost message or new host)
  useEffect(() => {
    if (picked === undefined || myVote !== undefined || (mine && !st.cfg.solo)) return;
    const id = setTimeout(() => relay("vote", { id: me, author, val: picked }), 1500);
    return () => clearTimeout(id);
  });
  if (!sub) return null;
  return (
    <div>
      <Timer left={left} total={VOTE_SECS} />
      <p className="mt-3 text-center font-display font-semibold text-muted">
        Meme {st.idx + 1}/{st.order.length}
      </p>
      <div key={author} className="mx-auto mt-2 max-w-lg animate-[meme-in_.35s_ease-out]">
        <MemeView tpl={sub.tpl} lines={sub.lines} />
      </div>
      {mine && !st.cfg.solo ? (
        <p className="mt-5 text-center font-display text-xl font-semibold">{t("Das ist dein Meme! Mal sehen, was die anderen sagen …", "That’s your meme! Let’s see what the others think …")}</p>
      ) : !st.players[me] ? (
        <p className="mt-5 text-center font-semibold text-muted">{t("Du schaust zu.", "You’re watching.")}</p>
      ) : (
        <div className="mx-auto mt-5 grid max-w-lg grid-cols-4 gap-2">
          {RATINGS.map((r) => (
            <button key={r.v} type="button" onClick={() => vote(r.v)} className={`flex flex-col items-center rounded-2xl border-[3px] py-2 transition-transform active:scale-95 ${shown === r.v ? "scale-105 border-ink bg-[#ffe8a3]" : "border-transparent bg-white"}`} aria-pressed={shown === r.v}>
              <span className="text-3xl leading-none">{r.emo}</span>
              <span className="mt-1 text-[13px] font-bold">{t(r.de, r.en)}</span>
            </button>
          ))}
        </div>
      )}
      <p className="mt-3 text-center text-[14px] font-semibold text-muted">
        {count}/{voters.length} {t("haben bewertet", "voted")}
      </p>
    </div>
  );
}

// ---------------------------------------------------------------- results

function Results({ st, me, left }: { st: MState; me: string; left: number }) {
  const t = useT();
  const ranked = [...st.order].sort((a, b) => (st.roundPts[b] || 0) - (st.roundPts[a] || 0));
  const top = ranked[0];
  const last = st.round >= st.cfg.rounds;
  return (
    <div>
      <p className="text-center font-display text-lg font-semibold text-muted">
        {last ? t("Gleich kommt das Ergebnis", "Final results in") : t("Nächste Runde in", "Next round in")} {left} s
      </p>
      {!top ? (
        <p className="card mt-4 p-6 text-center font-display text-xl font-semibold">{t("Diese Runde hat niemand etwas geschrieben 😴", "Nobody wrote anything this round 😴")}</p>
      ) : (
        <div className="mt-4 grid items-start gap-6 md:grid-cols-[1.15fr_1fr]">
          <div className="mx-auto w-full max-w-lg">
            <p className="mb-2 text-center font-display text-2xl font-semibold">🏆 {t("Meme der Runde", "Meme of the round")}</p>
            <MemeView tpl={st.subs[top].tpl} lines={st.subs[top].lines} />
            <p className="mt-2 text-center font-display text-xl font-semibold">
              {st.players[top]?.name}
              {st.cfg.mode !== "entspannt" && ` · +${st.roundPts[top] || 0}`}
            </p>
          </div>
          <ol className="card grid gap-2 p-4">
            {ranked.map((a, i) => (
              <li key={a} className={`flex items-center gap-3 rounded-2xl px-3 py-2 ${a === me ? "bg-[#ffe8a3]" : "bg-paper"}`}>
                <span className="w-6 font-display text-lg font-bold">{i + 1}</span>
                <div className="w-14 shrink-0">
                  <MemeView tpl={st.subs[a].tpl} lines={[]} className="!border-2 !rounded-md" />
                </div>
                <span className="flex-1 truncate font-semibold">{st.players[a]?.name}</span>
                <span className="text-[15px]">{reactions(st.votes[a])}</span>
                {st.cfg.mode !== "entspannt" && <span className="font-display text-lg font-bold">+{st.roundPts[a] || 0}</span>}
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}

function reactions(v: Record<string, number> | undefined) {
  const c = [0, 0, 0, 0];
  Object.values(v || {}).forEach((x) => c[x]++);
  return RATINGS.filter((r) => c[r.v]).map((r) => `${r.emo}${c[r.v] > 1 ? c[r.v] : ""}`).join(" ");
}

// ---------------------------------------------------------------- end

function End({ st, me, isHost, commit }: { st: MState; me: string; isHost: boolean; commit: Commit }) {
  const t = useT();
  const rank = Object.entries(st.players).sort((a, b) => b[1].score - a[1].score);
  const podium = [rank[1], rank[0], rank[2]];
  const relaxed = st.cfg.mode === "entspannt";
  return (
    <div>
      {!relaxed && (
        <div className="mx-auto flex max-w-lg items-end justify-center gap-3">
          {podium.map((r, i) =>
            r ? (
              <div key={r[0]} className="flex flex-1 flex-col items-center">
                <span className="text-3xl">{["🥈", "🥇", "🥉"][i]}</span>
                <span className={`mt-1 max-w-full truncate font-display text-lg font-semibold ${r[0] === me ? "underline" : ""}`}>{r[1].name}</span>
                <span className="font-display text-[15px] text-muted">{r[1].score} {t("P.", "pts")}</span>
                <div className="mt-1 w-full rounded-t-2xl border-[3px] border-ink" style={{ height: [90, 130, 64][i], background: ["#d9d2c5", "#f5c84c", "#f0a35e"][i] }} />
              </div>
            ) : (
              <div key={i} className="flex-1" />
            )
          )}
        </div>
      )}
      {!relaxed && rank.length > 3 && (
        <ol start={4} className="mx-auto mt-4 grid max-w-lg gap-1.5">
          {rank.slice(3).map(([id, p], i) => (
            <li key={id} className="flex justify-between rounded-2xl bg-white px-4 py-2 font-semibold">
              <span>{i + 4}. {p.name}</span>
              <span className="font-display">{p.score}</span>
            </li>
          ))}
        </ol>
      )}

      <h2 className="mt-10 text-2xl font-semibold">{t("Die besten Memes", "Best memes")}</h2>
      <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {st.best.map((b, i) => (
          <SaveableMeme key={i} b={b} label={`${t("Runde", "Round")} ${b.round} · ${b.name}${relaxed ? "" : ` · ${b.pts} ${t("P.", "pts")}`}`} />
        ))}
      </div>

      <div className="mt-8 flex flex-wrap justify-center gap-3">
        {isHost ? (
          <button type="button" className="btn-primary" onClick={() => commit((s) => ({ phase: "lobby", round: 0, n: s.n + 1, best: [], assign: {}, done: [], subs: {}, order: [], votes: {}, roundPts: {}, players: Object.fromEntries(Object.entries(s.players).map(([id, p]) => [id, { ...p, score: 0 }])) }))}>
            {t("Nochmal spielen", "Play again")}
          </button>
        ) : (
          <p className="font-semibold text-muted">{t("Der Admin kann eine neue Runde starten.", "The admin can start a new game.")}</p>
        )}
        <Link href="/andere-spiele" className="btn-ghost">{t("Andere Spiele", "Other games")}</Link>
      </div>
    </div>
  );
}

function SaveableMeme({ b, label }: { b: Best; label: string }) {
  const t = useT();
  const ref = useRef<SVGSVGElement>(null);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    const T = TEMPLATE_BY_KEY[b.tpl];
    if (!ref.current || !T) return;
    setBusy(true);
    try {
      const el = document.querySelector(".font-display");
      const font = el ? getComputedStyle(el).fontFamily : "sans-serif";
      const blob = await memeToPng(ref.current, T, b.lines, font);
      if (!blob) return;
      const file = new File([blob], `meme-${b.tpl}.png`, { type: "image/png" });
      const nav = navigator as Navigator & { canShare?: (d: object) => boolean; share?: (d: object) => Promise<void> };
      if (nav.canShare?.({ files: [file] }) && nav.share) {
        await nav.share({ files: [file], title: "Meme-Schmiede" }).catch(() => {});
      } else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = file.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      }
    } catch {
    } finally {
      setBusy(false);
    }
  };
  return (
    <figure>
      <MemeView tpl={b.tpl} lines={b.lines} svgRef={ref} />
      <figcaption className="mt-2 flex items-center gap-2">
        <span className="flex-1 truncate text-[15px] font-semibold">{label}</span>
        <button type="button" className="btn-ghost !px-3 !py-1 text-[14px]" onClick={save} disabled={busy}>
          {t("Bild speichern", "Save picture")}
        </button>
      </figcaption>
    </figure>
  );
}

"use client";

import Link from "@/components/Link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { getName, nameProblem } from "@/lib/leaderboard";
import {
  MP_DAILY,
  gameDesc,
  gameTitle,
  countsFor,
  isDaily,
  timesFor,
  MAX_PLAYERS,
  MP_GAMES,
  TIEFGANG_DEFAULT_SECS,
  buildQuestions,
  loadScript,
  cleanCode,
  colorFor,
  gameOf,
  judge,
  loadHost,
  newCode,
  rareAnswers,
  realtime,
  saveHost,
  tabId,
  tiefgangQ,
  validCode,
  isChessCode,
  isMemeCode,
  type AnswerMsg,
  type GameId,
  type HostSave,
  type Phase,
  type PAns,
  type QView,
  type RoomState,
} from "@/lib/mp";
import { MAX_PTS, check, emojiFor, meters, tierName, tierOf, type Answer, type Question } from "@/lib/tiefgang";
import { OceanScene } from "../tiefgang/OceanScene";
import { Creature } from "../tiefgang/Creatures";
import type { Impact } from "../tiefgang/OceanFx";
import { Suggestion } from "../Suggestion";
import { DailySolution } from "./DailySolution";
import { prefetchOrte } from "@/lib/tiefgangOrte";
import { CarRace, GoldRace, type RaceRow } from "./MpRace";
import { GameArt } from "../GameArt";
import { Piece } from "../schach/Pieces";
import { DailyGame } from "@/app/(de)/taeglich/[spiel]/DailyGame";
import { MpDailyContext, mpLoad, type MpDaily } from "@/lib/mpDaily";
import { dayNumber, formatDay, type DailyResult } from "@/lib/daily";
import { localHref, useLang, useT, type Lang } from "@/lib/i18n";
import { ansName, qHint, qText } from "@/lib/tiefgang-i18n";

type Member = { name: string; host: boolean; at: number };
/** Chess games (/schach) wait for an opponent in the same lobby, with game "schach". */
type LobbyEntry = { code: string; title: string; game: GameId | "schach" | "meme"; players: number; phase: Phase | "playing" };

const NAME_KEY = "geografik:mpname";
function storedName() {
  try {
    return localStorage.getItem(NAME_KEY) || getName() || "";
  } catch {
    return "";
  }
}
function storeName(n: string) {
  try {
    localStorage.setItem(NAME_KEY, n);
  } catch {}
}

// ======================================================================
// Entry: start screen or room
// ======================================================================

export function Multiplayer() {
  const lang = useLang();
  const t = useT();
  const params = useSearchParams();
  const router = useRouter();
  const urlCode = cleanCode(params.get("code") || "");
  const [me, setMe] = useState("");
  const [name, setName] = useState("");
  const [joined, setJoined] = useState<{ code: string; host: boolean; duel?: boolean; game?: GameId } | null>(null);

  useEffect(() => {
    setMe(tabId());
    setName(storedName());
  }, []);

  // chess codes (S…) belong to /schach
  useEffect(() => {
    if (isChessCode(urlCode)) router.replace(localHref(lang, `/schach?code=${urlCode}`));
    else if (isMemeCode(urlCode)) router.replace(localHref(lang, `/memes?code=${urlCode}`));
  }, [urlCode, lang, router]);

  // coming back after a refresh: rejoin straight away (as admin if this tab created the room)
  useEffect(() => {
    if (!me || joined || !validCode(urlCode) || isChessCode(urlCode) || isMemeCode(urlCode)) return;
    const saved = loadHost(urlCode);
    const n = storedName();
    if (saved && n) setJoined({ code: urlCode, host: true });
    else if (n && sessionStorage.getItem("kt:mp:in") === urlCode) setJoined({ code: urlCode, host: false });
  }, [me, urlCode, joined]);

  const enter = (code: string, host: boolean, duel = false, game?: GameId) => {
    storeName(name.trim());
    try {
      sessionStorage.setItem("kt:mp:in", code);
    } catch {}
    setJoined({ code, host, duel, game });
    router.replace(localHref(lang, `/multiplayer?code=${code}`), { scroll: false });
  };
  const leave = () => {
    if (joined) saveHost(joined.code, null);
    try {
      sessionStorage.removeItem("kt:mp:in");
    } catch {}
    setJoined(null);
    router.replace(localHref(lang, "/multiplayer"), { scroll: false });
  };

  if (!me) return <div className="min-h-[60vh]" aria-busy="true" />;
  if (joined) return <Room key={joined.code} code={joined.code} me={me} name={name.trim()} host={joined.host} duel={!!joined.duel} game={joined.game} onLeave={leave} />;
  return <Start name={name} setName={setName} initialCode={urlCode} onEnter={enter} />;
}

// ======================================================================
// Start screen
// ======================================================================

function Start({ name, setName, initialCode, onEnter }: { name: string; setName: (s: string) => void; initialCode: string; onEnter: (code: string, host: boolean, duel?: boolean, game?: GameId) => void }) {
  const lang = useLang();
  const t = useT();
  const router = useRouter();
  const [code, setCode] = useState(initialCode);
  const [err, setErr] = useState("");
  const invited = validCode(initialCode);
  const problem = name.trim() ? nameProblem(name, lang) : t("Gib zuerst deinen Namen ein.", "Enter your name first.");

  const go = (c: string, host: boolean, duel = false, game?: GameId) => {
    if (problem) return setErr(problem);
    if (!host && !validCode(c)) return setErr(t("Der Code hat 5 Zeichen, zum Beispiel K7QXM.", "The code has 5 characters, e.g. K7QXM."));
    setErr("");
    if (!host && isChessCode(c)) {
      storeName(name.trim());
      return router.push(localHref(lang, `/schach?code=${c}`));
    }
    if (!host && isMemeCode(c)) {
      storeName(name.trim());
      return router.push(localHref(lang, `/memes?code=${c}`));
    }
    onEnter(c, host, duel, game);
  };

  return (
    <div className="mx-auto max-w-3xl px-4 pb-16 pt-6 sm:pt-10">
      <h1 className="text-[32px] font-semibold leading-tight sm:text-[44px]">{t("Mit Freunden spielen", "Play with friends")}</h1>
      <p className="mt-2 max-w-xl text-lg text-muted">
        {invited ? (
          <>
            {t("Du wurdest zum Server", "You’ve been invited to server")} <strong className="font-display text-ink">{initialCode}</strong>
            {t(" eingeladen. Gib deinen Namen ein und tritt bei.", ". Enter your name and join.")}
          </>
        ) : (
          t(
            "Erstelle einen Server für deine ganze Gruppe oder fordere einen Freund zum 1v1 heraus. Alle bekommen dieselbe Frage, und wenn alle geantwortet haben, vergleicht ihr eure Antworten.",
            "Create a server for your whole group or challenge a friend to a 1v1. Everyone gets the same question, and once everyone has answered you compare your answers."
          )
        )}
      </p>

      <label className="mt-7 block">
        <span className="mb-1.5 block font-display text-lg font-semibold">{t("Dein Name", "Your name")}</span>
        <input
          className="input max-w-sm"
          value={name}
          maxLength={20}
          autoComplete="nickname"
          placeholder={t("z. B. Sam", "e.g. Sam")}
          onChange={(e) => {
            setName(e.target.value);
            setErr("");
          }}
          onKeyDown={(e) => e.key === "Enter" && invited && go(initialCode, false)}
        />
      </label>

      {invited ? (
        <div className="mt-5 flex flex-wrap gap-3">
          <button type="button" className="btn-primary" onClick={() => go(initialCode, false)}>
            {t(`Server ${initialCode} beitreten`, `Join server ${initialCode}`)}
          </button>
          <Link href="/multiplayer" className="btn-ghost">
            {t("Anderen Server wählen", "Choose another server")}
          </Link>
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="card flex flex-col p-5">
            <h2 className="text-2xl font-semibold">{t("Server erstellen", "Create a server")}</h2>
            <p className="mt-1 flex-1 text-muted">{t(`Für eine Gruppe bis ${MAX_PLAYERS} Spieler. Du bist der Admin und entscheidest, welches Spiel gespielt wird.`, `For a group of up to ${MAX_PLAYERS} players. You’re the admin and decide which game is played.`)}</p>
            <button type="button" className="btn-primary mt-4" onClick={() => go(newCode(), true)}>
              {t("Server erstellen", "Create server")}
            </button>
          </div>
          <div className="card flex flex-col p-5">
            <h2 className="text-2xl font-semibold">{t("1v1 gegen einen Freund", "1v1 against a friend")}</h2>
            <p className="mt-1 flex-1 text-muted">{t("Nur ihr zwei. Du wählst das Spiel, schickst deinem Freund den Code und ihr spielt gegeneinander.", "Just the two of you. You pick the game, send your friend the code and play head to head.")}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" className="btn-primary" onClick={() => go(newCode(), true, true)}>
                {t("1v1 starten", "Start a 1v1")}
              </button>
              <button type="button" className="btn-ghost" onClick={() => go(newCode(), true, true, "spurensuche")}>
                {t("Spurensuche 1v1", "Where Am I? 1v1")}
              </button>
            </div>
            <p className="mt-2 text-sm text-muted">{t("Spurensuche gibt es jetzt auch auf Servern: gleiche Orte in Street View, wer näher tippt, gewinnt.", "Where Am I? now works on servers too: the same Street View places, whoever guesses closer wins.")}</p>
          </div>
          <div className="chunk flex flex-col gap-4 p-5 text-white sm:col-span-2 sm:flex-row sm:items-center" style={{ background: "linear-gradient(120deg, #3f86dd 0%, #1d3f7a 60%, #2c2a35 100%)", ["--edge" as string]: "#14213d" }}>
            <Piece p={2} className="h-14 w-14 shrink-0" />
            <span className="flex-1">
              <span className="block font-display text-2xl font-semibold">{t("Schach 1v1", "Chess 1v1")}</span>
              <span className="block text-[15px] font-semibold text-white/85">{t("Eine echte Partie gegen deinen Freund, mit Uhr, Remis-Angebot und Revanche. Oder erst gegen Bots üben.", "A real game against your friend, with clock, draw offers and rematch. Or practise against bots first.")}</span>
            </span>
            <span className="flex flex-wrap gap-2">
              <button
                type="button"
                className="btn-ghost"
                onClick={() => {
                  if (name.trim() && !problem) storeName(name.trim());
                  router.push(localHref(lang, "/schach?neu=online"));
                }}
              >
                {t("Schach-Partie erstellen", "Create a chess game")}
              </button>
              <Link href="/schach" className="btn-ghost !bg-white/15 !text-white !shadow-none">
                {t("Gegen Bots", "Vs bots")}
              </Link>
            </span>
          </div>
        </div>
      )}
      {err && (
        <p className="mt-3 font-semibold text-bad" role="alert">
          {err}
        </p>
      )}

      {!invited && (
        <section className="mt-12">
          <h2 className="text-[28px] font-semibold">Lobby</h2>
          <p className="mt-1 text-muted">{t("Tritt einem offenen Server bei oder gib den Code ein, den du bekommen hast. Beitreten geht auch noch, während ein Spiel startet.", "Join an open server or enter the code you were given. You can still join while a game is starting.")}</p>
          <div className="mt-4 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
            <OpenServers onJoin={(c) => go(c, false)} />
            <div className="card flex flex-col p-5">
              <h3 className="text-xl font-semibold">{t("Mit Code beitreten", "Join with a code")}</h3>
              <p className="mt-1 text-[15px] text-muted">{t("Den Code bekommst du vom Admin oder von deinem Gegner.", "You get the code from the admin or your opponent.")}</p>
              <div className="mt-4 flex gap-2">
                <input
                  className="input min-w-0 flex-1 text-center font-display text-xl uppercase tracking-[0.25em]"
                  value={code}
                  placeholder="K7QXM"
                  inputMode="text"
                  autoCapitalize="characters"
                  aria-label={t("Server-Code", "Server code")}
                  onChange={(e) => {
                    setCode(cleanCode(e.target.value));
                    setErr("");
                  }}
                  onKeyDown={(e) => e.key === "Enter" && go(code, false)}
                />
                <button type="button" className="btn-primary" onClick={() => go(code, false)}>
                  {t("Beitreten", "Join")}
                </button>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

function OpenServers({ onJoin }: { onJoin: (code: string) => void }) {
  const lang = useLang();
  const t = useT();
  const [list, setList] = useState<LobbyEntry[] | null>(null);
  useEffect(() => {
    const c = realtime().channel("kt:lobby");
    c.on("presence", { event: "sync" }, () => {
      const raw = c.presenceState<LobbyEntry>();
      const seen = new Map<string, LobbyEntry>();
      for (const k in raw) for (const e of raw[k]) if (e.code && !seen.has(e.code)) seen.set(e.code, e);
      const open = (p: LobbyEntry["phase"]) => p === "lobby" || p === "countdown";
      setList([...seen.values()].sort((a, b) => Number(!open(a.phase)) - Number(!open(b.phase)) || b.players - a.players));
    });
    c.subscribe((s) => s === "SUBSCRIBED" && setList((l) => l ?? []));
    const t = setTimeout(() => setList((l) => l ?? []), 5000);
    return () => {
      clearTimeout(t);
      realtime().removeChannel(c);
    };
  }, []);

  return (
    <div className="card p-5">
      <h3 className="text-xl font-semibold">{t("Offene Server", "Open servers")}</h3>
      {list == null ? (
        <p className="mt-2 text-muted">{t("Suche Server …", "Looking for servers …")}</p>
      ) : list.length === 0 ? (
        <p className="mt-2 text-[15px] text-muted">{t("Gerade ist kein öffentlicher Server offen. Erstelle oben einfach selbst einen – er erscheint dann hier für alle.", "No public server is open right now. Just create one above – it then shows up here for everyone.")}</p>
      ) : (
        <ul className="mt-3 grid gap-2.5">
          {list.map((e) => (
            <li key={e.code} className="flex items-center gap-3 rounded-2xl bg-paper px-4 py-3">
              <span className="min-w-0 flex-1">
                <span className="block truncate font-display text-lg font-semibold">{e.game === "schach" ? t(`Schach mit ${e.title}`, `Chess with ${e.title}`) : e.game === "meme" ? t(`Meme-Schmiede bei ${e.title}`, `Meme Forge with ${e.title}`) : serverName(e.title, lang)}</span>
                <span className="block text-[15px] text-muted">
                  {e.game === "schach"
                    ? t("Schach 1v1 · wartet auf einen Gegner", "Chess 1v1 · waiting for an opponent")
                    : e.game === "meme"
                    ? `${t("Meme-Partyspiel", "Meme party game")} · ${e.players} ${t("Spieler", e.players === 1 ? "player" : "players")} · ${e.phase === "lobby" ? t("wartet auf den Start", "waiting to start") : t("Spiel läuft", "game in progress")}`
                    : `${gameTitle(e.game, lang)} · ${e.players} ${e.players === 1 ? t("Spieler", "player") : t("Spieler", "players")} · ${e.phase === "lobby" ? t("wartet auf den Start", "waiting to start") : e.phase === "countdown" ? t("startet gleich", "starting now") : t("Spiel läuft", "game in progress")}`}
                </span>
              </span>
              <button type="button" className={`${e.phase === "lobby" || e.phase === "countdown" ? "btn-primary" : "btn-ghost"} shrink-0`} onClick={() => onJoin(e.code)}>
                {t("Beitreten", "Join")}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ======================================================================
// Room
// ======================================================================

type Conn = "verbinde" | "ok" | "fehlt" | "weg" | "zu" | "fehler";

function freshState(code: string, me: string, name: string, duel = false, game: GameId = "koscher"): RoomState {
  return {
    seq: 0,
    round: 0,
    code,
    hostId: me,
    title: name,
    pub: !duel,
    duel,
    rival: "",
    game,
    n: isDaily(game) ? 1 : 10,
    secs: 0,
    phase: "lobby",
    i: 0,
    total: 0,
    q: null,
    endsAt: 0,
    sentAt: 0,
    done: [],
    reveal: null,
    scores: {},
    names: {},
  };
}

/** In a duel only the admin and the seated opponent play; everyone else is turned away. */
const plays = (s: RoomState, id: string) => !s.duel || id === s.hostId || id === s.rival;
function onlyPlayers(s: RoomState, m: Record<string, Member>) {
  if (!s.duel) return m;
  return Object.fromEntries(Object.entries(m).filter(([id]) => plays(s, id)));
}

function Room({ code, me, name, host, duel, game, onLeave }: { code: string; me: string; name: string; host: boolean; duel: boolean; game?: GameId; onLeave: () => void }) {
  const lang = useLang();
  const t = useT();
  const [st, setSt] = useState<RoomState | null>(null);
  const [members, setMembers] = useState<Record<string, Member>>({});
  const [conn, setConn] = useState<Conn>(host ? "ok" : "verbinde");
  const [mine, setMine] = useState<{ round: number; i: number; msg: AnswerMsg; label: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [dive, setDive] = useState<{ round: number; list: DiveR[] }>({ round: -1, list: [] });
  const ch = useRef<RealtimeChannel | null>(null);
  const H = useRef<HostSave | null>(null);
  const membersRef = useRef<Record<string, Member>>({});
  const offset = useRef(0);
  const stRef = useRef<RoomState | null>(null);
  stRef.current = st;
  const [joinedAt] = useState(() => Date.now());
  const [switchAsk, setSwitchAsk] = useState(false);

  // ---------------- admin ----------------

  const send = useCallback((event: string, payload: unknown) => {
    ch.current?.send({ type: "broadcast", event, payload });
  }, []);

  const commit = useCallback(
    (next: RoomState) => {
      const s = { ...next, seq: next.seq + 1, sentAt: Date.now() };
      H.current!.st = s;
      saveHost(code, H.current);
      setSt(s);
      send("state", s);
    },
    [code, send]
  );

  const rebroadcast = useCallback(() => {
    if (H.current) send("state", { ...H.current.st, sentAt: Date.now() });
  }, [send]);

  const reveal = useCallback(() => {
    const h = H.current;
    if (!h || h.st.phase !== "frage") return;
    const s = h.st;
    const hq = h.qs[s.i];
    const ids = new Set([...Object.keys(membersRef.current).filter((id) => plays(s, id)), ...Object.keys(h.answers)]);
    const answers: Record<string, ReturnType<typeof judge>> = {};
    const scores = { ...s.scores };
    const names = { ...s.names };
    for (const id of ids) {
      answers[id] = h.answers[id] ?? null;
      scores[id] = (scores[id] || 0) + (answers[id]?.pts || 0);
      names[id] = membersRef.current[id]?.name ?? names[id] ?? "?";
    }
    commit({
      ...s,
      phase: "aufloesung",
      endsAt: 0,
      scores,
      names,
      reveal: { correct: hq.correct, explain: hq.explain, src: hq.src, answers, rare: hq.view.kind === "tiefgang" ? rareAnswers(hq.view.key) : undefined },
    });
  }, [commit]);

  const checkAll = useCallback(() => {
    const s = H.current?.st;
    if (!s || s.phase !== "frage") return;
    const present = Object.keys(membersRef.current).filter((id) => plays(s, id));
    if (present.length && present.every((id) => s.done.includes(id))) reveal();
  }, [reveal]);

  const ask = useCallback(
    (base: RoomState, i: number) => {
      const h = H.current!;
      h.answers = {};
      commit({ ...base, phase: "frage", i, q: h.qs[i].view, done: [], reveal: null, endsAt: base.secs ? Date.now() + base.secs * 1000 : 0 });
    },
    [commit]
  );

  const onAnswer = useCallback(
    (msg: AnswerMsg) => {
      const h = H.current;
      if (!h) return;
      const s = h.st;
      if (s.phase !== "frage" || msg.i !== s.i || s.done.includes(msg.pid) || !plays(s, msg.pid)) return rebroadcast();
      h.answers[msg.pid] = judge(h.qs[s.i], msg);
      commit({ ...s, done: [...s.done, msg.pid], names: { ...s.names, [msg.pid]: membersRef.current[msg.pid]?.name ?? s.names[msg.pid] ?? "?" } });
      checkAll();
    },
    [commit, checkAll, rebroadcast]
  );

  const start = async () => {
    const h = H.current;
    if (!h || busy) return;
    setBusy(true);
    try {
      h.qs = await buildQuestions(h.st.game, h.st.n);
      if (h.st.duel && !(h.st.rival && membersRef.current[h.st.rival])) return;
      const names: Record<string, string> = {};
      for (const [id, m] of Object.entries(membersRef.current)) if (plays(h.st, id)) names[id] = m.name;
      const base = { ...h.st, round: h.st.round + 1, total: h.qs.length, scores: {}, names };
      commit({ ...base, phase: "countdown", q: null, reveal: null, done: [], i: 0, endsAt: 0, startsAt: Date.now() + COUNT_MS });
      clearTimeout(go.current);
      go.current = setTimeout(() => {
        const cur = H.current?.st;
        if (cur && cur.phase === "countdown" && cur.round === base.round) ask(cur, 0);
      }, COUNT_MS + GO_MS);
    } finally {
      setBusy(false);
    }
  };
  const nextQ = () => {
    const s = H.current?.st;
    if (!s || s.phase !== "aufloesung") return;
    if (s.i + 1 < s.total) ask(s, s.i + 1);
    else commit({ ...s, phase: "ende", q: null });
  };
  const go = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(go.current), []);
  // an admin who reloads during the countdown still starts the game
  useEffect(() => {
    if (!host || st?.phase !== "countdown" || !st.startsAt) return;
    const r = st.round;
    const tm = setTimeout(() => {
      const cur = H.current?.st;
      if (cur && cur.phase === "countdown" && cur.round === r && H.current?.qs?.length) ask(cur, 0);
    }, Math.max(0, st.startsAt - Date.now()) + GO_MS + 400);
    return () => clearTimeout(tm);
  }, [host, st?.phase, st?.startsAt, st?.round, ask]);
  const toLobby = () => H.current && commit({ ...H.current.st, phase: "lobby", q: null, reveal: null, done: [], i: 0, total: 0, endsAt: 0 });
  const setting = (p: Partial<RoomState>) => H.current && H.current.st.phase === "lobby" && commit({ ...H.current.st, ...p });
  // duel (admin): give the free seat to whoever joined first; free it again if they leave before the game
  const seat = useCallback(() => {
    const h = H.current;
    if (!h || !h.st.duel) return;
    const s = h.st;
    const m = membersRef.current;
    if (s.rival && (m[s.rival] || s.phase !== "lobby")) return;
    const next = Object.entries(m)
      .filter(([id, x]) => id !== s.hostId && !x.host)
      .sort((a, b) => (a[1].at || 0) - (b[1].at || 0) || a[0].localeCompare(b[0]))[0]?.[0] ?? "";
    if (next !== (s.rival ?? "")) commit({ ...s, rival: next });
  }, [commit]);

  const close = () => {
    send("closed", {});
    onLeave();
  };

  // time limit (admin)
  useEffect(() => {
    if (!host || st?.phase !== "frage" || !st.endsAt) return;
    const t = setTimeout(reveal, Math.max(0, st.endsAt - Date.now()) + 800);
    return () => clearTimeout(t);
  }, [host, st?.phase, st?.endsAt, st?.i, reveal]);

  // ---------------- channel ----------------

  useEffect(() => {
    if (host) {
      H.current = loadHost(code) ?? { st: freshState(code, me, name, duel, game), qs: [], answers: {} };
      setSt(H.current.st);
    }
    const c = realtime().channel(`kt:room:${code}`, { config: { broadcast: { self: false }, presence: { key: me } } });
    c.on("presence", { event: "sync" }, () => {
      const raw = c.presenceState<Member>();
      const m: Record<string, Member> = {};
      for (const k in raw) if (raw[k][0]) m[k] = { name: raw[k][0].name, host: raw[k][0].host, at: raw[k][0].at };
      membersRef.current = m;
      setMembers(m);
      if (host) {
        seat();
        checkAll();
      }
    });
    c.on("broadcast", { event: "state" }, ({ payload }) => {
      if (host) return;
      const s = payload as RoomState;
      if (s.code !== code) return;
      offset.current = Date.now() - s.sentAt;
      setSt((prev) => (!prev || s.seq >= prev.seq || s.hostId !== prev.hostId ? s : prev));
      setConn("ok");
    });
    c.on("broadcast", { event: "hello" }, () => host && rebroadcast());
    c.on("broadcast", { event: "answer" }, ({ payload }) => host && onAnswer(payload as AnswerMsg));
    c.on("broadcast", { event: "closed" }, () => !host && setConn("zu"));
    c.subscribe(async (status) => {
      if (status === "SUBSCRIBED") {
        await c.track({ name, host, at: joinedAt });
        if (host) rebroadcast();
        else c.send({ type: "broadcast", event: "hello", payload: { pid: me } });
      }
    });
    ch.current = c;
    return () => {
      ch.current = null;
      realtime().removeChannel(c);
    };
  }, [code, me, name, host, duel, game, joinedAt, checkAll, onAnswer, rebroadcast, seat]);

  // players: ask for the state until it arrives
  useEffect(() => {
    if (host || st) return;
    const t0 = Date.now();
    const t = setInterval(() => {
      if (Date.now() - t0 > 9000) {
        setConn("fehlt");
        clearInterval(t);
      } else send("hello", { pid: me });
    }, 1500);
    return () => clearInterval(t);
  }, [host, st, me, send]);

  // players: notice when the admin is gone
  const hostHere = Object.values(members).some((m) => m.host);
  useEffect(() => {
    if (host || !st || conn === "zu") return;
    if (hostHere) {
      if (conn === "weg") setConn("ok");
      return;
    }
    const t = setTimeout(() => setConn("weg"), 12000);
    return () => clearTimeout(t);
  }, [host, st, hostHere, conn]);

  // players: resend an answer the admin has not confirmed yet
  useEffect(() => {
    if (host || !mine || !st || st.phase !== "frage" || st.round !== mine.round || st.i !== mine.i || st.done.includes(me)) return;
    const t = setInterval(() => send("answer", mine.msg), 2000);
    return () => clearInterval(t);
  }, [host, mine, st, me, send]);

  // admin: show public rooms in the server list
  const lobbyEntry: LobbyEntry | null =
    host && st?.pub ? { code, title: st.title, game: st.game, players: Math.max(1, Object.keys(members).length), phase: st.phase } : null;
  const lobbyKey = lobbyEntry ? JSON.stringify(lobbyEntry) : "";
  const lobbyCh = useRef<RealtimeChannel | null>(null);
  useEffect(() => {
    if (!lobbyKey) return;
    const entry = JSON.parse(lobbyKey) as LobbyEntry;
    if (lobbyCh.current) {
      lobbyCh.current.track(entry);
      return;
    }
    const c = realtime().channel("kt:lobby", { config: { presence: { key: code } } });
    lobbyCh.current = c;
    c.on("presence", { event: "sync" }, () => {}); // presence is only switched on for channels that listen to it
    c.subscribe((s) => s === "SUBSCRIBED" && c.track(JSON.parse(lobbyKeyRef.current || lobbyKey)));
  }, [lobbyKey, code]);
  const lobbyKeyRef = useRef(lobbyKey);
  lobbyKeyRef.current = lobbyKey;
  useEffect(() => {
    if (lobbyKey || !lobbyCh.current) return;
    realtime().removeChannel(lobbyCh.current);
    lobbyCh.current = null;
  }, [lobbyKey]);
  useEffect(
    () => () => {
      if (lobbyCh.current) realtime().removeChannel(lobbyCh.current);
      lobbyCh.current = null;
    },
    []
  );

  // ---------------- answering (everyone, admin included) ----------------

  const myAns = mine && st && mine.round === st.round && mine.i === st.i && st.phase !== "lobby" ? mine : null;
  const answer = (part: Pick<AnswerMsg, "choice" | "tg" | "daily">, label: string, d?: Omit<DiveR, "i">) => {
    const s = stRef.current;
    if (!s || s.phase !== "frage" || myAns) return;
    const msg: AnswerMsg = { pid: me, i: s.i, ...part };
    setMine({ round: s.round, i: s.i, msg, label });
    if (d) setDive((x) => ({ round: s.round, list: [...(x.round === s.round ? x.list.filter((r) => r.i !== s.i) : []), { ...d, i: s.i }] }));
    if (host) onAnswer(msg);
    else send("answer", msg);
  };

  // ---------------- render ----------------

  if (conn === "fehlt" || conn === "weg" || conn === "zu" || conn === "fehler") {
    const text =
      conn === "fehlt"
        ? t(`Den Server ${code} gibt es nicht oder der Admin ist gerade nicht online. Prüf den Code und versuch es noch einmal.`, `Server ${code} doesn’t exist or the admin isn’t online right now. Check the code and try again.`)
        : conn === "zu"
          ? t("Der Admin hat den Server geschlossen.", "The admin closed the server.")
          : t("Der Admin hat den Server verlassen. Sobald er zurückkommt, geht es hier weiter.", "The admin left the server. As soon as they’re back, the game continues here.");
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="text-3xl font-semibold">{conn === "fehlt" ? t("Server nicht gefunden", "Server not found") : conn === "zu" ? t("Server geschlossen", "Server closed") : t("Admin weg", "Admin gone")}</h1>
        <p className="mt-3 text-lg text-muted">{text}</p>
        <button type="button" className="btn-primary mt-6" onClick={onLeave}>
          {t("Zur Server-Auswahl", "Back to servers")}
        </button>
      </div>
    );
  }
  if (!st) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center" aria-busy="true">
        <p className="font-display text-2xl font-semibold">{t(`Verbinde mit Server ${code} …`, `Connecting to server ${code} …`)}</p>
      </div>
    );
  }

  const ids = Object.keys(members);
  const full = st.duel
    ? !host && (st.rival ? st.rival !== me : st.phase !== "lobby")
    : !host && !st.names[me] && st.phase !== "lobby" && ids.length > MAX_PLAYERS;
  const shown = onlyPlayers(st, members);

  return (
    <div className="mx-auto max-w-3xl px-4 pb-16 pt-5 sm:pt-8">
      <RoomBar st={st} members={shown} me={me} />
      {full ? (
        <p className="mt-8 text-center text-lg font-semibold">
          {st.duel
            ? t("Dieses 1v1 ist schon voll – hier spielen nur zwei. Erstell einfach dein eigenes.", "This 1v1 is already full – only two can play. Just start your own.")
            : t(`Der Server ist voll (${MAX_PLAYERS} Spieler).`, `The server is full (${MAX_PLAYERS} players).`)}
        </p>
      ) : st.phase === "lobby" ? (
        <LobbyView st={st} host={host} members={shown} me={me} busy={busy} onSetting={setting} onStart={start} />
      ) : st.phase === "countdown" ? (
        <CountdownView st={st} members={shown} me={me} offset={host ? 0 : offset.current} />
      ) : st.phase === "frage" && st.q ? (
        <QuestionView st={st} q={st.q} members={shown} me={me} host={host} myAns={myAns} offset={host ? 0 : offset.current} onAnswer={answer} onForce={reveal} dive={dive.round === st.round ? dive.list : []} />
      ) : st.phase === "aufloesung" && st.q && st.reveal ? (
        <RevealView st={st} q={st.q} me={me} host={host} onNext={nextQ} dive={dive.round === st.round ? dive.list : []} />
      ) : st.phase === "ende" ? (
        <EndView st={st} me={me} host={host} onLobby={toLobby} />
      ) : null}

      <div className="mt-10 flex flex-wrap justify-center gap-3 border-t-2 border-line pt-6">
        {host && st.phase !== "lobby" && (
          <button
            type="button"
            className={switchAsk ? "btn-primary" : "btn-ghost"}
            onClick={() => {
              if (!switchAsk) return setSwitchAsk(true);
              setSwitchAsk(false);
              clearTimeout(go.current);
              toLobby();
            }}
            onBlur={() => setSwitchAsk(false)}
          >
            {switchAsk ? t("Runde abbrechen und zur Lobby?", "End this round and go to the lobby?") : t("Spiel wechseln", "Change game")}
          </button>
        )}
        {host ? (
          <button type="button" className="btn-ghost" onClick={close}>
            {st.duel ? t("1v1 beenden", "End 1v1") : t("Server schließen", "Close server")}
          </button>
        ) : (
          <button type="button" className="btn-ghost" onClick={onLeave}>
            {st.duel ? t("1v1 verlassen", "Leave 1v1") : t("Server verlassen", "Leave server")}
          </button>
        )}
      </div>
    </div>
  );
}

// ======================================================================
// Pieces
// ======================================================================

function Avatar({ id, name, size = 36, dim = false }: { id: string; name: string; size?: number; dim?: boolean }) {
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-full border-[2.5px] border-ink font-display font-semibold text-white ${dim ? "opacity-35" : ""}`}
      style={{ width: size, height: size, background: colorFor(id), fontSize: size * 0.45 }}
      aria-hidden="true"
    >
      {(name || "?").trim().charAt(0).toUpperCase()}
    </span>
  );
}

function RoomBar({ st, members, me }: { st: RoomState; members: Record<string, Member>; me: string }) {
  const lang = useLang();
  const t = useT();
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = `${location.origin}${lang === "en" ? "/en" : ""}/multiplayer?code=${st.code}`;
    const text = st.duel
      ? t(`Ich fordere dich zum 1v1 auf Koshertrivia heraus – Code ${st.code}`, `I challenge you to a 1v1 on Koshertrivia – code ${st.code}`)
      : t(`Spiel mit mir auf Koshertrivia – Server-Code ${st.code}`, `Play with me on Koshertrivia – server code ${st.code}`);
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) return await navigator.share({ title: "Koshertrivia", text, url });
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  };
  const n = Object.keys(members).length;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="truncate font-display text-lg font-semibold text-muted">{st.duel ? t(`1v1 von ${st.title}`, `${st.title}’s 1v1`) : serverName(st.title, lang)}</p>
        <p className="flex items-center gap-2">
          <span className="text-muted">Code</span>
          <span className="font-display text-3xl font-semibold tracking-[0.18em]">{st.code}</span>
        </p>
      </div>
      <div className="flex items-center gap-3">
        <span className="font-semibold text-muted" aria-live="polite">
          {st.duel ? `${n}/2 ${t("Spieler", "players")}` : `${n} ${n === 1 ? t("Spieler", "player") : t("Spieler", "players")} online`}
        </span>
        <button type="button" className="btn-ghost" onClick={share}>
          {copied ? t("Link kopiert", "Link copied") : t("Einladen", "Invite")}
        </button>
      </div>
      <span className="sr-only">{members[me] ? t("Du bist verbunden.", "You’re connected.") : ""}</span>
    </div>
  );
}

function Players({ members, me, done }: { members: Record<string, Member>; me: string; done?: string[] }) {
  const lang = useLang();
  const t = useT();
  const list = Object.entries(members).sort((a, b) => Number(b[1].host) - Number(a[1].host) || a[1].name.localeCompare(b[1].name));
  return (
    <ul className="flex flex-wrap gap-2">
      {list.map(([id, m]) => {
        const ok = done?.includes(id);
        return (
          <li key={id} className={`flex items-center gap-2 rounded-full bg-white py-1 pl-1 pr-3 shadow-[0_3px_0_var(--color-edge)] ${done && !ok ? "opacity-60" : ""}`}>
            <Avatar id={id} name={m.name} size={30} />
            <span className="font-semibold">
              {m.name}
              {id === me && <span className="text-muted"> ({t("du", "you")})</span>}
            </span>
            {m.host && <span className="rounded-full bg-[#f3d272] px-2 text-xs font-bold">Admin</span>}
            {done && (ok ? <span className="font-bold text-ok" aria-label={t("hat geantwortet", "answered")}>✓</span> : <span className="text-muted" aria-label={t("denkt noch", "still thinking")}>…</span>)}
          </li>
        );
      })}
    </ul>
  );
}

// ---------------- lobby ----------------

function LobbyView({
  st,
  host,
  members,
  me,
  busy,
  onSetting,
  onStart,
}: {
  st: RoomState;
  host: boolean;
  members: Record<string, Member>;
  me: string;
  busy: boolean;
  onSetting: (p: Partial<RoomState>) => void;
  onStart: () => void;
}) {
  const lang = useLang();
  const t = useT();
  const g = gameOf(st.game);
  const ready = !st.duel || Object.keys(members).length >= 2;
  return (
    <div className="mt-6">
      <LobbyStage st={st} host={host} members={members} me={me} busy={busy} ready={ready} onStart={onStart} />
      {host ? (
        <div className="mt-10">
          <h2 className="text-2xl font-semibold">{t("Spiel einstellen", "Game settings")}</h2>
          <p className="text-[15px] text-muted">{t("Alle in der Lobby sehen deine Auswahl sofort.", "Everyone in the lobby sees your choice right away.")}</p>
          <h3 className="mt-5 text-xl font-semibold">{t("Welches Spiel?", "Which game?")}</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {MP_GAMES.map((x) => {
              const on = x.id === st.game;
              return (
                <button
                  key={x.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => onSetting(switchTo(st, x.id))}
                  className={`chunk relative px-4 py-3.5 text-left ${x.light ? "text-white" : "text-ink"} ${on ? "outline outline-4 outline-offset-2 outline-ink" : ""}`}
                  style={{ background: x.bg, ["--edge" as string]: x.edge }}
                >
                  <span className="block font-display text-xl font-semibold">{lang === "en" ? x.titleEn : x.title}</span>
                  <span className={`block text-[15px] font-semibold ${x.light ? "text-white/80" : "text-ink/70"}`}>{gameDesc(x, lang)}</span>
                  {on && (
                    <span className="absolute right-3 top-3 grid h-7 w-7 place-items-center rounded-full bg-white text-ink" aria-hidden="true">
                      ✓
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <h3 className="mt-6 text-xl font-semibold">{t("Tägliche Spiele", "Daily games")}</h3>
          <p className="text-[15px] text-muted">{t("Jede Runde ist ein zufälliges Rätsel aus dem Archiv. Wenn alle fertig sind, vergleicht ihr eure Ergebnisse.", "Each round is a random puzzle from the archive. Once everyone is done, you compare your results.")}</p>
          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {MP_DAILY.filter((x) => !x.duelOnly || st.duel).map((x) => {
              const on = x.id === st.game;
              return (
                <button
                  key={x.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => onSetting(switchTo(st, x.id))}
                  className={`chunk relative flex items-center gap-2 px-2.5 py-2 text-left font-display font-semibold ${on ? "outline outline-4 outline-offset-2 outline-ink" : ""}`}
                  style={{ background: x.bg, ["--edge" as string]: x.edge }}
                >
                  <GameArt game={x.id} className="h-9 w-12 shrink-0" />
                  <span className="text-[15px] leading-tight">{lang === "en" ? x.titleEn : x.title}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <fieldset>
              <legend className="mb-2 font-display text-lg font-semibold">{isDaily(st.game) ? t("Runden", "Rounds") : t("Fragen", "Questions")}</legend>
              <div className="flex flex-wrap gap-2">
                {countsFor(st.game).map((n) => (
                  <button key={n} type="button" className="chip" aria-pressed={st.n === n} onClick={() => onSetting({ n })}>
                    {n}
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="mb-2 font-display text-lg font-semibold">{isDaily(st.game) ? t("Zeit pro Runde", "Time per round") : t("Zeit pro Frage", "Time per question")}</legend>
              <div className="flex flex-wrap gap-2">
                {timesFor(st.game).map((tm) => (
                  <button key={tm} type="button" className="chip" aria-pressed={st.secs === tm} onClick={() => onSetting({ secs: tm })}>
                    {tm ? (tm >= 60 ? `${tm / 60} Min` : `${tm} s`) : t("Ohne Limit", "No limit")}
                  </button>
                ))}
              </div>
            </fieldset>
          </div>

          {!st.duel && (
          <label className="mt-6 flex cursor-pointer items-start gap-3">
            <input type="checkbox" className="mt-1 h-5 w-5 accent-[#2c2a35]" checked={st.pub} onChange={(e) => onSetting({ pub: e.target.checked })} />
            <span>
              <span className="block font-semibold">{t("In „Offene Server“ anzeigen", "Show in “Open servers”")}</span>
              <span className="block text-[15px] text-muted">{t("Aus: Nur wer den Code hat, kann beitreten.", "Off: only people with the code can join.")}</span>
            </span>
          </label>
          )}

          <button type="button" className="btn-primary mt-7 w-full text-lg sm:w-auto" disabled={busy || !ready} onClick={onStart}>
            {busy ? t("Lade …", "Loading …") : t("Spiel starten", "Start the game")}
          </button>
          <p className="mt-2 text-[15px] text-muted">{st.duel ? t("Starten geht, sobald dein Gegner da ist.", "You can start as soon as your opponent is here.") : isDaily(st.game) ? t("Wer später dazukommt, steigt bei der nächsten Runde ein.", "Anyone joining later starts with the next round.") : t("Wer später dazukommt, steigt bei der nächsten Frage ein.", "Anyone joining later starts with the next question.")}</p>
        </div>
      ) : null}
    </div>
  );
}

const STEP_MS = 550; // each of 3 · 2 · 1
const COUNT_MS = 3 * STEP_MS;
const GO_MS = 450; // "Start!" stays this long before the first question

/** Settings line under the game title ("10 questions · 30 seconds per question"). */
function settingsLine(st: RoomState, lang: Lang) {
  if (lang === "en")
    return isDaily(st.game)
      ? `${st.n} ${st.n === 1 ? "round" : "rounds"} · ${st.secs ? `${st.secs / 60} min per round` : "no time limit"}`
      : `${st.n} questions · ${st.secs ? `${st.secs} s per question` : "no time limit"}`;
  return isDaily(st.game)
    ? `${st.n} ${st.n === 1 ? "Runde" : "Runden"} · ${st.secs ? `${st.secs / 60} Min. pro Runde` : "ohne Zeitlimit"}`
    : `${st.n} Fragen · ${st.secs ? `${st.secs} s pro Frage` : "ohne Zeitlimit"}`;
}

/** The waiting room after creating or joining: code, chosen game, every player popping in, and the start button. */
function LobbyStage({ st, host, members, me, busy, ready, onStart }: { st: RoomState; host: boolean; members: Record<string, Member>; me: string; busy: boolean; ready: boolean; onStart: () => void }) {
  const lang = useLang();
  const t = useT();
  const g = gameOf(st.game);
  const list = Object.entries(members).sort((a, b) => Number(b[1].host) - Number(a[1].host) || (a[1].at || 0) - (b[1].at || 0));
  const n = list.length;
  return (
    <section className="mp-room card" aria-label={t("Warteraum", "Waiting room")}>
      <div className="mp-room-top">
        <div className="min-w-0">
          <p className="text-sm font-bold text-ink/65">{st.duel ? t("1v1 · Code", "1v1 · code") : t("Server-Code", "Server code")}</p>
          <div className="mt-1 flex gap-1.5" aria-label={`Code ${st.code}`}>
            {st.code.split("").map((ch, k) => (
              <span key={k} className="mp-tile" style={{ animationDelay: `${k * 60}ms` }}>
                {ch}
              </span>
            ))}
          </div>
        </div>
        <div className="mp-game" key={st.game}>
          <span className="mp-swatch" style={{ background: g.bg }} aria-hidden="true" />
          <span>
          <span className="block font-display text-xl font-semibold leading-tight">{lang === "en" ? g.titleEn : g.title}</span>
          <span className="block text-sm font-bold text-ink/65">{settingsLine(st, lang)}</span>
          </span>
        </div>
      </div>

      <div className="px-5 pb-5 pt-4 sm:px-6">
        <p className="mp-open">
          <span className={`mp-led${st.pub && !st.duel ? " on" : ""}`} aria-hidden="true" />
          {st.duel
            ? t("Privat – dein Gegner kommt mit dem Code oder dem Einladungslink.", "Private – your opponent joins with the code or the invite link.")
            : st.pub
              ? t("Offen – der Server steht in der Lobby unter „Offene Server“. Beitreten geht jederzeit, auch während des Starts.", "Open – the server is listed in the lobby under “Open servers”. People can join any time, even during the start.")
              : t("Privat – beitreten nur mit dem Code.", "Private – join only with the code.")}
        </p>

        <ul className="mp-players" aria-live="polite">
          {list.map(([id, m], k) => (
            <li key={id} className="mp-p" style={{ animationDelay: `${(k % 6) * 0.3}s` }}>
              <span className="mp-pop">
                {m.host && (
                  <span className="mp-crown" aria-hidden="true">
                    ♛
                  </span>
                )}
                <Avatar id={id} name={m.name} size={56} />
              </span>
              <span className="mt-1.5 max-w-[88px] truncate text-[15px] font-bold">
                {m.name}
                {id === me && <span className="font-semibold text-muted"> ({t("du", "you")})</span>}
              </span>
            </li>
          ))}
          {st.duel && n < 2 && (
            <li className="mp-p">
              <span className="mp-empty" aria-hidden="true">
                ?
              </span>
              <span className="mt-1.5 text-[15px] font-bold text-muted">{t("Gegner", "Opponent")}</span>
            </li>
          )}
        </ul>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t-2 border-dashed border-line pt-4">
          <p className="font-bold">
            {st.duel ? (n < 2 ? t("Warte auf deinen Gegner", "Waiting for your opponent") : t("Beide sind da.", "You’re both here.")) : `${n} ${t("Spieler im Server", n === 1 ? "player on the server" : "players on the server")}`}
            {!host && (
              <span className="mp-wait font-semibold text-muted">
                {" · "}
                {t("Warte auf den Start", "Waiting for the start")}
                <span aria-hidden="true">
                  <i>.</i>
                  <i>.</i>
                  <i>.</i>
                </span>
              </span>
            )}
          </p>
          {host && (
            <button type="button" className="btn-primary mp-go" disabled={busy || !ready} onClick={onStart}>
              {busy ? t("Lade …", "Loading …") : t("Spiel starten", "Start the game")}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

/** Short WebAudio beep for the countdown (no files needed). */
function beep(freq: number, dur = 0.16, vol = 0.12) {
  try {
    const w = window as unknown as { __ktac?: AudioContext; webkitAudioContext?: typeof AudioContext };
    const C = window.AudioContext || w.webkitAudioContext;
    if (!C) return;
    const c = (w.__ktac ||= new C());
    if (c.state === "suspended") void c.resume();
    const o = c.createOscillator();
    const gn = c.createGain();
    o.type = "triangle";
    o.frequency.value = freq;
    const t0 = c.currentTime;
    gn.gain.setValueAtTime(0.0001, t0);
    gn.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
    gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(gn).connect(c.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  } catch {}
}
const soundOn = () => {
  try {
    return localStorage.getItem("kt-sound") !== "0";
  } catch {
    return true;
  }
};

/** 3 · 2 · 1 · Start! – quick, for everyone in the room at the same moment; people can still join meanwhile. */
function CountdownView({ st, members, me, offset }: { st: RoomState; members: Record<string, Member>; me: string; offset: number }) {
  const lang = useLang();
  const t = useT();
  const g = gameOf(st.game);
  const end = (st.startsAt ?? 0) + offset;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      setNow(Date.now());
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  const left = end - now;
  const n = left > 0 ? Math.min(3, Math.ceil(left / STEP_MS)) : 0; // 3, 2, 1, then 0 = "Start!"
  const last = useRef<number | null>(null);
  useEffect(() => {
    if (last.current === n) return;
    last.current = n;
    if (soundOn()) beep(n ? 523 : 1047, n ? 0.12 : 0.35, n ? 0.11 : 0.15);
    try {
      navigator.vibrate?.(n ? 25 : [50, 30, 90]);
    } catch {}
  }, [n]);
  const ids = Object.keys(members);
  const tone = ["var(--color-ok)", "var(--color-bad)", "var(--color-orange)", "var(--color-brand)"][n];
  return (
    <div className="mp-count" role="timer" aria-live="assertive" style={{ ["--tone" as string]: tone, ["--g" as string]: g.bg }}>
      <p className="mp-ctitle">{lang === "en" ? g.titleEn : g.title}</p>
      <div className="mp-num-wrap">
        <span key={`r${n}`} className="mp-ring" aria-hidden="true" />
        <span key={n} className={`mp-num${n ? "" : " go"}`}>
          {n || "Start!"}
        </span>
      </div>
      <div className="mp-cplayers" aria-hidden="true">
        {ids.slice(0, 14).map((id) => (
          <span key={id}>
            <Avatar id={id} name={members[id].name} size={34} />
          </span>
        ))}
      </div>
      <p className="mp-cme">
        {members[me] ? t("Mach dich bereit!", "Get ready!") : ""} {!st.duel && t(`Code ${st.code} – beitreten geht noch.`, `Code ${st.code} – you can still join.`)}
      </p>
      <p className="sr-only">{n ? t(`Start in ${n}`, `Starting in ${n}`) : t("Los geht’s", "Here we go")}</p>
    </div>
  );
}

// ---------------- question ----------------

function useCountdown(endsAt: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!endsAt) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [endsAt]);
  return endsAt ? Math.max(0, Math.ceil((endsAt - now) / 1000)) : null;
}

function QHead({ st, children }: { st: RoomState; children?: React.ReactNode }) {
  const lang = useLang();
  const t = useT();
  const g = gameOf(st.game);
  return (
    <div className="mt-6 flex items-center justify-between gap-3">
      <p className="font-display text-lg font-semibold">
        {lang === "en" ? g.titleEn : g.title}{" "}
        <span className="text-muted">
          · {isDaily(st.game) ? t("Runde", "Round") : t("Frage", "Question")} {st.i + 1} {t("von", "of")} {st.total}
        </span>
      </p>
      {children}
    </div>
  );
}

function QuestionView({
  st,
  q,
  members,
  me,
  host,
  myAns,
  offset,
  onAnswer,
  onForce,
  dive,
}: {
  st: RoomState;
  q: QView;
  members: Record<string, Member>;
  me: string;
  host: boolean;
  myAns: { label: string } | null;
  offset: number;
  onAnswer: (part: Pick<AnswerMsg, "choice" | "tg" | "daily">, label: string, d?: Omit<DiveR, "i">) => void;
  onForce: () => void;
  dive: DiveR[];
}) {
  const lang = useLang();
  const t = useT();
  const left = useCountdown(st.endsAt ? st.endsAt + offset : 0);
  const present = Object.keys(members);
  const doneN = present.filter((id) => st.done.includes(id)).length;
  const g = gameOf(st.game);

  if (q.kind === "tiefgang")
    return <TgQuestion st={st} q={q} members={members} me={me} host={host} myAns={myAns} left={left} onAnswer={onAnswer} onForce={onForce} dive={dive} />;
  if (q.kind === "daily")
    return <DailyRound st={st} q={q} members={members} me={me} host={host} myAns={myAns} left={left} onAnswer={onAnswer} onForce={onForce} />;

  return (
    <div>
      <QHead st={st}>
        {left != null && (
          <span className={`grid h-12 w-12 place-items-center rounded-full border-[3px] border-ink font-display text-xl font-semibold tabular-nums ${left <= 5 ? "bg-bad text-white" : "bg-white"}`} aria-label={t(`${left} Sekunden übrig`, `${left} seconds left`)}>
            {left}
          </span>
        )}
      </QHead>

      {raceKind(st) && (
        <div className="mt-3">
          <RaceBoard st={st} me={me} rows={raceRows(st, members)} animate={false} />
        </div>
      )}

      <div className={`chunk mt-3 px-5 py-6 sm:px-8 sm:py-8 ${g.light ? "text-white" : "text-ink"}`} style={{ background: g.bg, ["--edge" as string]: g.edge }}>
        {q.kind === "choice" && q.cat && <span className={`rounded-full px-3 py-1 text-sm font-bold ${g.light ? "bg-white/15" : "bg-white/60"}`}>{lang === "en" ? q.catEn ?? q.cat : q.cat}</span>}
        {q.kind === "choice" && q.lv && raceKind(st) && (
          <span className={`ml-2 rounded-full px-3 py-1 text-sm font-bold ${g.light ? "bg-white/25" : "bg-white/80"}`}>
            {[t("Leicht", "Easy"), t("Mittel", "Medium"), t("Schwer", "Hard")][q.lv - 1]} · {q.lv * 10} {st.game === "halal" ? "km" : "Gold"}
          </span>
        )}
        {q.kind === "choice" && q.img && (
          <div className="mx-auto mb-4 mt-1 flex w-full max-w-sm items-center justify-center rounded-2xl bg-surface p-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={q.img} alt={t("Flagge", "Flag")} className="max-h-44 w-auto rounded-md border-2 border-ink/15" />
          </div>
        )}
        <h2 className={`font-display font-semibold leading-tight ${q.kind === "choice" && q.img ? "text-center text-2xl" : "mt-3 text-[28px] sm:text-4xl"}`}>
          {questionText(st, q, lang)}
        </h2>
      </div>

      <div className="mt-5">
        {myAns ? (
          <div className="card p-5 text-center" role="status">
            <p className="text-muted">{t("Deine Antwort", "Your answer")}</p>
            <p className="font-display text-2xl font-semibold">{myAns.label}</p>
            <p className="mt-3 font-semibold">{t("Warte auf die anderen …", "Waiting for the others …")}</p>
          </div>
        ) : q.kind === "choice" ? (
          <div className={`grid gap-3 ${q.options.length === 4 ? "sm:grid-cols-2" : "sm:grid-cols-3"}`}>
            {q.options.map((o, k) => (
              <button key={o.id} type="button" className="btn-ghost min-h-[60px] justify-start gap-3 px-4 text-left text-lg" onClick={() => onAnswer({ choice: o.id }, optLabel(o, lang))}>
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-surface font-display text-base" aria-hidden="true">
                  {"ABCD"[k]}
                </span>
                {optLabel(o, lang)}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <div className="mt-7">
        <p className="mb-2 font-semibold" aria-live="polite">
          {t(`${doneN} von ${present.length} haben geantwortet`, `${doneN} of ${present.length} have answered`)}
        </p>
        <Players members={members} me={me} done={st.done} />
        {host && doneN < present.length && (
          <button type="button" className="btn-ghost mt-4" onClick={onForce}>
            {t("Nicht mehr warten – Antworten zeigen", "Stop waiting – show answers")}
          </button>
        )}
      </div>
    </div>
  );
}

function TiefgangInput({ qkey, timeUp, onDone, dark = false }: { qkey: string; timeUp: boolean; onDone: (a: Answer | null) => void; dark?: boolean }) {
  const lang = useLang();
  const t = useT();
  const q = useMemo<Question | undefined>(() => tiefgangQ(qkey), [qkey]);
  useEffect(() => {
    void prefetchOrte(qkey);
  }, [qkey]);
  const [v, setV] = useState("");
  const [sug, setSug] = useState<{ name: string; for: string } | null>(null);
  const [err, setErr] = useState("");
  const [shake, setShake] = useState(0);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => ref.current?.focus(), []);
  if (!q) return <p className="font-semibold text-bad">{t("Diese Frage konnte nicht geladen werden.", "This question could not be loaded.")}</p>;

  const submit = () => {
    if (timeUp) return;
    const r = check(q, v, sug?.for === v, lang);
    if (r.ok) return onDone(r.answer);
    if (r.suggest) {
      setSug({ name: r.suggest, for: v });
      setErr("");
      return;
    }
    setSug(null);
    setErr(r.reason);
    setShake((s) => s + 1);
    navigator.vibrate?.(120);
    ref.current?.select();
  };

  return (
    <div>
      <style>{`@keyframes mpshake { 0% { transform: translateX(0); box-shadow: 0 0 0 3px #d6453d } 15%,55% { transform: translateX(-9px) } 35%,75% { transform: translateX(9px) } 100% { transform: translateX(0) } } .mp-shake { animation: mpshake .5s ease-in-out } @media (prefers-reduced-motion: reduce) { .mp-shake { animation: none } }`}</style>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <input
          key={`in${shake}`}
          ref={ref}
          className={`input min-w-0 flex-1 text-ink ${shake ? "mp-shake" : ""}`}
          value={v}
          disabled={timeUp}
          autoFocus={shake > 0}
          placeholder={timeUp ? t("Die Zeit ist um", "Time’s up") : t("Deine Antwort", "Your answer")}
          aria-label={t("Deine Antwort", "Your answer")}
          onChange={(e) => {
            setV(e.target.value);
            setErr("");
          }}
        />
        <button type="submit" className={`btn-primary ${dark ? "bg-[#f3d272] text-ink shadow-[0_4px_0_#b8962f] hover:bg-[#f7dc8a]" : ""}`} disabled={timeUp || !v.trim()}>
          {dark ? t("Tauchen", "Dive") : t("Antworten", "Answer")}
        </button>
      </form>
      {sug && <Suggestion dark={dark} name={sug.name} onTake={() => { setV(sug.name); setSug(null); }} hint={t("oder nochmal Enter, wenn du deine Schreibweise meinst", "or press Enter again to keep your spelling")} />}
      {err && <p className={`mt-2 font-semibold ${dark ? "text-[#ffb4ae]" : "text-bad"}`}>{err} {t("Versuch es nochmal.", "Try again.")}</p>}
      <button type="button" className={`mt-3 text-[15px] font-semibold underline underline-offset-2 ${dark ? "text-white/70 hover:text-white" : "text-muted hover:text-ink"}`} onClick={() => onDone(null)}>
        {t("Passen – mir fällt nichts ein", "Pass – I’ve got nothing")}
      </button>
    </div>
  );
}

// ---------------- reveal ----------------

function RevealView({ st, q, me, host, onNext, dive }: { st: RoomState; q: QView; me: string; host: boolean; onNext: () => void; dive: DiveR[] }) {
  const lang = useLang();
  const t = useT();
  const rv = st.reveal!;
  const ids = Object.keys(rv.answers);
  const nameOf = (id: string) => st.names[id] ?? "?";
  const last = st.i + 1 >= st.total;
  const mineA = rv.answers[me];

  if (q.kind === "daily") return <DailyReveal st={st} q={q} me={me} host={host} onNext={onNext} />;

  return (
    <div>
      <QHead st={st} />
      <div className="card mt-3 px-5 py-5 sm:px-7">
        <h2 className="font-display text-2xl font-semibold leading-tight sm:text-3xl">
          {questionText(st, q, lang)}
        </h2>
        {q.kind === "choice" && q.img && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={q.img} alt={t("Flagge", "Flag")} className="mt-3 h-20 w-auto rounded-md border-2 border-ink/15" />
        )}
        {ids.includes(me) && (
          <p className={`mt-3 inline-block rounded-full px-3 py-1 font-bold text-white ${mineA?.ok ? "bg-ok" : "bg-bad"}`}>
            {q.kind === "tiefgang"
              ? mineA
                ? t(`+${mineA.pts} Punkte`, `+${mineA.pts} points`)
                : t("Keine Antwort", "No answer")
              : mineA?.ok
                ? raceKind(st)
                  ? t(`Richtig! +${mineA.pts} ${st.game === "halal" ? "km" : "Gold"}`, `Correct! +${mineA.pts} ${st.game === "halal" ? "km" : "gold"}`)
                  : t("Richtig!", "Correct!")
                : mineA
                  ? t("Leider falsch", "Wrong")
                  : t("Keine Antwort", "No answer")}
          </p>
        )}
      </div>

      {raceKind(st) && (
        <div className="mt-4">
          <RaceBoard key={`${st.round}-${st.i}`} st={st} me={me} rows={raceRows(st, null, rv.answers)} animate />
        </div>
      )}

      {q.kind === "choice" ? (
        <ul className="mt-4 grid gap-2.5">
          {q.options.map((o) => {
            const who = ids.filter((id) => rv.answers[id]?.choice === o.id);
            const right = o.id === rv.correct;
            return (
              <li key={o.id} className={`rounded-2xl border-[3px] px-4 py-3 ${right ? "border-ok bg-[#e5f4e3]" : "border-line bg-white"}`}>
                <div className="flex items-center justify-between gap-3">
                  <span className="font-display text-lg font-semibold">
                    {right && <span className="mr-1.5 text-ok" aria-hidden="true">✓</span>}
                    {optLabel(o, lang)}
                    {right && <span className="sr-only"> ({t("richtig", "correct")})</span>}
                  </span>
                  <span className="font-semibold tabular-nums text-muted">{who.length}</span>
                </div>
                {who.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {who.map((id) => (
                      <span key={id} className="flex items-center gap-1.5 rounded-full bg-white py-0.5 pl-0.5 pr-2.5 text-[15px] font-semibold shadow-[0_2px_0_var(--color-edge)]">
                        <Avatar id={id} name={nameOf(id)} size={24} />
                        {nameOf(id)}
                      </span>
                    ))}
                  </div>
                )}
              </li>
            );
          })}
          {ids.some((id) => !rv.answers[id]) && (
            <li className="px-1 text-[15px] text-muted">
              {t("Ohne Antwort", "No answer")}: {ids.filter((id) => !rv.answers[id]).map(nameOf).join(", ")}
            </li>
          )}
        </ul>
      ) : (
        <div className="mt-4">
          <TgStage total={myDepth(st, me, dive)} list={dive} className="mb-4 h-[260px] sm:h-[300px]" />
          <ul className="grid gap-2">
            {[...ids]
              .sort((a, b) => (rv.answers[b]?.pts ?? -1) - (rv.answers[a]?.pts ?? -1))
              .map((id) => {
                const a = rv.answers[id];
                return (
                  <li key={id} className="card flex items-center gap-3 px-4 py-2.5">
                    <Avatar id={id} name={nameOf(id)} size={32} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] text-muted">{nameOf(id)}</span>
                      <span className="block truncate font-display text-lg font-semibold">{a ? ansName(a.label, lang) : t("Keine Antwort", "No answer")}</span>
                    </span>
                    <span className="text-2xl" aria-hidden="true">
                      {emojiFor(a?.pts ?? 0)}
                    </span>
                    <span className="w-12 text-right font-display text-xl font-semibold tabular-nums">{a?.pts ?? 0}</span>
                  </li>
                );
              })}
          </ul>
          {rv.rare && rv.rare.length > 0 && (
            <p className="mt-3 text-[15px] text-muted">
              {t("Besonders selten wären gewesen", "Really rare ones would have been")}: {rv.rare.map((r) => `${ansName(r.name, lang)} (${r.pts})`).join(", ")}
            </p>
          )}
        </div>
      )}

      {rv.explain && (
        <div className="mt-4 rounded-2xl bg-surface px-5 py-4">
          <p className="text-[17px] leading-relaxed">{lang === "en" ? rv.explainEn ?? rv.explain : rv.explain}</p>
          {rv.src && (
            <p className="mt-2 text-[15px] font-semibold text-muted">
              {t("Quelle", "Source")}: {lang === "en" ? rv.srcEn ?? rv.src : rv.src}
            </p>
          )}
        </div>
      )}

      <Scores st={st} me={me} compact />

      <div className="mt-6">
        {host ? (
          <button type="button" className="btn-primary w-full text-lg sm:w-auto" onClick={onNext}>
            {last ? t("Zum Endstand", "Final standings") : t("Nächste Frage", "Next question")}
          </button>
        ) : (
          <p className="font-semibold text-muted">{last ? t("Der Admin zeigt gleich den Endstand …", "The admin will show the final standings soon …") : t("Der Admin startet gleich die nächste Frage …", "The admin will start the next question soon …")}</p>
        )}
      </div>
    </div>
  );
}

/** Koscher plays for gold, Halal drives km (10 / 20 / 30 by difficulty); everything else has no race board. */
const raceKind = (st: RoomState) => (st.game === "koscher" ? "gold" : st.game === "halal" ? "car" : null);
function raceRows(st: RoomState, members: Record<string, Member> | null, gained?: Record<string, PAns | null>): RaceRow[] {
  const ids = new Set([...Object.keys(st.scores), ...Object.keys(members ?? {}), ...Object.keys(gained ?? {})]);
  return [...ids].map((id) => {
    const now = st.scores[id] ?? 0;
    const a = gained?.[id];
    return { id, name: members?.[id]?.name ?? st.names[id] ?? "?", now, prev: now - (a?.pts ?? 0), hit: !!a?.ok, missed: !!gained && !a?.ok };
  });
}
function RaceBoard({ st, me, rows, animate }: { st: RoomState; me: string; rows: RaceRow[]; animate: boolean }) {
  const k = raceKind(st);
  if (!k) return null;
  const finish = Math.max(st.total * 15, ...rows.map((r) => r.now * 1.08), 30);
  return k === "gold" ? <GoldRace rows={rows} me={me} finish={finish} animate={animate} /> : <CarRace rows={rows} me={me} finish={finish} animate={animate} />;
}

function Scores({ st, me, compact = false }: { st: RoomState; me: string; compact?: boolean }) {
  const lang = useLang();
  const t = useT();
  const rows = Object.entries(st.scores)
    .map(([id, p]) => ({ id, p, name: st.names[id] ?? "?" }))
    .sort((a, b) => b.p - a.p || a.name.localeCompare(b.name));
  const unit = st.game === "koscher" ? "Gold" : st.game === "halal" ? "km" : st.game === "tiefgang" || isDaily(st.game) ? t("Punkte", "points") : t("richtig", "right");
  let rank = 0;
  let prev = -1;
  return (
    <div className={compact ? "mt-6" : "mt-5"}>
      {compact && <h3 className="mb-2 text-lg font-semibold">{t("Zwischenstand", "Standings")}</h3>}
      <ol className="grid gap-1.5">
        {rows.map((r, k) => {
          if (r.p !== prev) rank = k + 1;
          prev = r.p;
          const medal = !compact && rank <= 3 ? ["🥇", "🥈", "🥉"][rank - 1] : null;
          return (
            <li key={r.id} className={`flex items-center gap-3 rounded-xl px-3 ${compact ? "py-1.5" : "py-2.5"} ${r.id === me ? "bg-brand-soft" : "bg-white"}`}>
              <span className="w-7 text-center font-display text-lg font-semibold tabular-nums">{medal ?? `${rank}.`}</span>
              <Avatar id={r.id} name={r.name} size={compact ? 26 : 34} />
              <span className="min-w-0 flex-1 truncate font-semibold">
                {r.name}
                {r.id === me && <span className="text-muted"> ({t("du", "you")})</span>}
              </span>
              <span className="font-display text-lg font-semibold tabular-nums">
                {r.p} <span className="text-[15px] text-muted">{unit}</span>
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function EndView({ st, me, host, onLobby }: { st: RoomState; me: string; host: boolean; onLobby: () => void }) {
  const lang = useLang();
  const t = useT();
  const best = Math.max(0, ...Object.values(st.scores));
  const winners = Object.entries(st.scores)
    .filter(([, p]) => p === best)
    .map(([id]) => st.names[id] ?? "?");

  // winner / loser animation (public/fx/outcome.js), once per game for everyone who played
  useEffect(() => {
    const mine = st.scores[me];
    if (mine == null) return;
    const key = `kt-mp-outcome:${st.code}:${st.round}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {}
    const place = 1 + Object.values(st.scores).filter((p) => p > mine).length;
    const tie = mine === best && winners.length > 1;
    const win = mine === best;
    const n = Object.keys(st.scores).length;
    loadScript("/fx/outcome.js?v=1")
      .then(() => {
        const w = window as unknown as { ktOutcome?: (o: object) => void };
        w.ktOutcome?.({
          win,
          coins: st.game === "koscher",
          place: n > 2 ? String(place) : undefined,
          title: tie ? t("Unentschieden!", "It’s a draw!") : win ? t("Du hast gewonnen!", "You win!") : t("Verloren", "You lose"),
          sub: tie
            ? t(`Gleichstand mit ${best} Punkten`, `Level on ${best} points`)
            : win
              ? st.duel
                ? t(`Du schlägst ${Object.keys(st.scores).filter((id) => id !== me).map((id) => st.names[id] ?? "?")[0] ?? ""} mit ${mine} Punkten`, `You beat ${Object.keys(st.scores).filter((id) => id !== me).map((id) => st.names[id] ?? "?")[0] ?? ""} with ${mine} points`)
                : t(`Platz 1 von ${n} – ${mine} Punkte`, `1st of ${n} – ${mine} points`)
              : n > 2
                ? t(`Platz ${place} von ${n} – ${mine} Punkte. ${winners[0]} gewinnt.`, `${place}${place === 2 ? "nd" : place === 3 ? "rd" : "th"} of ${n} – ${mine} points. ${winners[0]} wins.`)
                : t(`${winners[0]} gewinnt mit ${best} zu ${mine}`, `${winners[0]} wins ${best} to ${mine}`),
          close: t("Tippen zum Schließen", "Tap to close"),
        });
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [st.code, st.round]);

  return (
    <div className="mt-6">
      <div className="chunk px-5 py-7 text-center" style={{ background: "#f3d272", ["--edge" as string]: "#c9a43c" }}>
        <p className="font-display text-lg font-semibold text-ink/70">{gameTitle(st.game, lang)} · {t("Endstand", "Final standings")}</p>
        <p className="mt-1 font-display text-3xl font-semibold sm:text-4xl">
          {winners.length === 1
            ? st.duel
              ? t(`${winners[0]} gewinnt das 1v1!`, `${winners[0]} wins the 1v1!`)
              : t(`${winners[0]} gewinnt!`, `${winners[0]} wins!`)
            : st.duel
              ? t("Unentschieden!", "It’s a draw!")
              : t(`Unentschieden: ${winners.join(" & ")}`, `Tie: ${winners.join(" & ")}`)}
        </p>
      </div>
      {raceKind(st) && (
        <div className="mt-5">
          <RaceBoard st={st} me={me} rows={raceRows(st, null)} animate={false} />
        </div>
      )}
      <Scores st={st} me={me} />
      <div className="mt-6">
        {host ? (
          <button type="button" className="btn-primary w-full text-lg sm:w-auto" onClick={onLobby}>
            {t("Neues Spiel wählen", "Pick a new game")}
          </button>
        ) : (
          <p className="font-semibold text-muted">{t("Der Admin wählt gleich das nächste Spiel …", "The admin is about to pick the next game …")}</p>
        )}
      </div>
    </div>
  );
}

// ---------------- daily games ----------------

function questionText(st: RoomState, q: QView, lang: Lang = "de") {
  if (q.kind === "daily") return "";
  if (q.kind === "tiefgang") {
    const tq = tiefgangQ(q.key);
    return tq ? qText(tq, lang) : q.text;
  }
  const text = lang === "en" ? q.textEn ?? q.text : q.text;
  return st.game === "koscher" || st.game === "halal" ? `${text}?` : text;
}
const optLabel = (o: { label: string; labelEn?: string }, lang: Lang) => (lang === "en" ? o.labelEn ?? o.label : o.label);
/** Rooms are named after the admin; older rooms still carry "Server von …". */
const serverName = (title: string, lang: Lang) => {
  const name = title.replace(/^Server von /, "");
  return lang === "en" ? `${name}’s server` : `Server von ${name}`;
};

/** Switching games keeps the settings that still fit, otherwise sensible defaults. */
function switchTo(st: RoomState, game: GameId): Partial<RoomState> {
  const counts = countsFor(game);
  const times = timesFor(game);
  const n = counts.includes(st.n) ? st.n : game === "spurensuche" ? 1 : isDaily(game) ? 3 : 10;
  let secs = times.includes(st.secs) ? st.secs : 0;
  if (game === "tiefgang" && !secs) secs = TIEFGANG_DEFAULT_SECS;
  return { game, n, secs };
}

const clock = (s: number) => (s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : `${s}`);

function DailyRound({
  st,
  q,
  members,
  me,
  host,
  myAns,
  left,
  onAnswer,
  onForce,
}: {
  st: RoomState;
  q: Extract<QView, { kind: "daily" }>;
  members: Record<string, Member>;
  me: string;
  host: boolean;
  myAns: { label: string } | null;
  left: number | null;
  onAnswer: (part: Pick<AnswerMsg, "choice" | "tg" | "daily">, label: string) => void;
  onForce: () => void;
}) {
  const lang = useLang();
  const t = useT();
  const send = useRef(onAnswer);
  send.current = onAnswer;
  const storeKey = `${st.code}:${st.round}:${st.i}`;
  const report = useCallback((r: DailyResult) => {
    send.current({ daily: { done: r.done, won: r.won, score: r.score, max: r.max, label: r.label, share: r.share } }, r.label);
  }, []);
  const ctx = useMemo<MpDaily>(() => ({ day: q.day, storeKey, onResult: report }), [q.day, storeKey, report]);
  // finished before a refresh: report again (the admin ignores doubles)
  useEffect(() => {
    const r = mpLoad(`${q.game}:${storeKey}`);
    if (r?.done && !st.done.includes(me)) report(r);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeKey]);

  const present = Object.keys(members);
  const doneN = present.filter((id) => st.done.includes(id)).length;
  const timeUp = left === 0 && !myAns;

  return (
    <div>
      <QHead st={st}>
        {left != null && (
          <span
            className={`grid h-12 min-w-12 place-items-center rounded-full border-[3px] border-ink px-2 font-display text-lg font-semibold tabular-nums ${left <= 10 ? "bg-bad text-white" : "bg-white"}`}
            aria-label={t(`${left} Sekunden übrig`, `${left} seconds left`)}
          >
            {clock(left)}
          </span>
        )}
      </QHead>

      <div className="sticky top-[68px] z-30 mt-3 sm:top-[76px]">
        <div className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-2.5 shadow-[0_3px_0_var(--color-edge)] ${myAns ? "bg-[#e5f4e3]" : "bg-white"}`} role="status" aria-live="polite">
          <span className="font-semibold">
            {myAns ? (
              <>
                {t("Fertig", "Done")}: <strong>{myAns.label}</strong> – {t("warte auf die anderen", "waiting for the others")}
              </>
            ) : timeUp ? (
              t("Die Zeit ist um.", "Time’s up.")
            ) : (
              t("Spiel das Rätsel – wenn alle fertig sind, vergleicht ihr.", "Play the puzzle – once everyone is done, you compare.")
            )}
          </span>
          <span className="font-semibold text-muted">
            {t(`${doneN} von ${present.length} fertig`, `${doneN} of ${present.length} done`)}
          </span>
        </div>
      </div>

      <div className={`mt-4 ${timeUp ? "pointer-events-none opacity-50" : ""}`}>
        <MpDailyContext.Provider value={ctx}>
          <div key={storeKey}>
            <DailyGame game={q.game} />
          </div>
        </MpDailyContext.Provider>
      </div>

      <div className="mt-7">
        <Players members={members} me={me} done={st.done} />
        {host && doneN < present.length && (
          <button type="button" className="btn-ghost mt-4" onClick={onForce}>
            {t("Nicht mehr warten – Ergebnisse zeigen", "Stop waiting – show results")}
          </button>
        )}
      </div>
    </div>
  );
}

function DailyReveal({ st, q, me, host, onNext }: { st: RoomState; q: Extract<QView, { kind: "daily" }>; me: string; host: boolean; onNext: () => void }) {
  const lang = useLang();
  const t = useT();
  const rv = st.reveal!;
  const ids = Object.keys(rv.answers).sort((a, b) => (rv.answers[b]?.pts ?? -1) - (rv.answers[a]?.pts ?? -1));
  const nameOf = (id: string) => st.names[id] ?? "?";
  const last = st.i + 1 >= st.total;
  const g = gameOf(st.game);
  const mineA = rv.answers[me];

  return (
    <div>
      <QHead st={st} />
      <div className="chunk mt-3 flex items-center gap-3 px-4 py-3" style={{ background: g.bg, ["--edge" as string]: g.edge }}>
        <GameArt game={q.game} className="h-11 w-14 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="font-display text-xl font-semibold leading-tight">
            {lang === "en" ? g.titleEn : g.title} <span className="text-ink/55">#{dayNumber(q.day)}</span>
          </p>
          <p className="text-sm font-semibold text-ink/70">{t("Rätsel vom", "Puzzle from")} {formatDay(q.day, lang)}</p>
        </div>
        {rv.answers[me] !== undefined && (
          <span className={`shrink-0 rounded-full px-3 py-1 font-bold text-white ${mineA ? "bg-ok" : "bg-bad"}`}>{mineA ? t(`+${mineA.pts} Punkte`, `+${mineA.pts} points`) : t("Nicht fertig", "Not finished")}</span>
        )}
      </div>

      <DailySolution game={q.game} day={q.day} />

      <h3 className="mt-6 font-display text-xl font-semibold">{t("So habt ihr abgeschnitten", "How everyone did")}</h3>
      <ul className="mt-3 grid gap-2.5">
        {ids.map((id, k) => {
          const a = rv.answers[id];
          return (
            <li key={id} className={`card px-4 py-3 ${id === me ? "ring-[3px] ring-brand-2" : ""}`}>
              <div className="flex items-center gap-3">
                <span className="w-6 text-center font-display text-lg font-semibold">{a ? k + 1 : "–"}</span>
                <Avatar id={id} name={nameOf(id)} size={32} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">
                    {nameOf(id)}
                    {id === me && <span className="text-muted"> ({t("du", "you")})</span>}
                  </span>
                  <span className="block text-[15px] text-muted">{a ? a.label : t("Nicht fertig geworden", "Didn’t finish")}</span>
                </span>
                <span className="font-display text-2xl font-semibold tabular-nums">{a?.pts ?? 0}</span>
              </div>
              {a?.share && <pre className="mt-2 whitespace-pre-wrap rounded-xl bg-paper px-3 py-2 font-sans text-sm font-semibold">{a.share.split("\n").slice(1).join("\n") || a.share}</pre>}
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-[15px] text-muted">{t("Punkte wie in der Bestenliste: 0 bis 100 pro Rätsel.", "Points as on the leaderboard: 0 to 100 per puzzle.")}</p>

      <Scores st={st} me={me} compact />

      <div className="mt-6">
        {host ? (
          <button type="button" className="btn-primary w-full text-lg sm:w-auto" onClick={onNext}>
            {last ? t("Zum Endstand", "Final standings") : t("Nächste Runde", "Next round")}
          </button>
        ) : (
          <p className="font-semibold text-muted">{last ? t("Der Admin zeigt gleich den Endstand …", "The admin will show the final standings soon …") : t("Der Admin startet gleich die nächste Runde …", "The admin will start the next round soon …")}</p>
        )}
      </div>
    </div>
  );
}

// ---------------- Tiefgang: the dive ----------------

type DiveR = { i: number; input: string; pts: number; answer?: string; id?: string; perle?: boolean };

/** My depth in metres: my own answers this game, or the admin's score after a reload. */
function myDepth(st: RoomState, me: string, dive: DiveR[]) {
  const local = dive.reduce((a, r) => a + r.pts, 0);
  return meters(Math.max(local, st.scores[me] ?? 0));
}

/** The ocean from the Tiefgang game: the camera glides down as your answers sink. */
function TgStage({ total, list, className = "", children }: { total: number; list: DiveR[]; className?: string; children?: React.ReactNode }) {
  const lang = useLang();
  const t = useT();
  const [cam, setCam] = useState(total);
  const camRef = useRef(total);
  const [sinking, setSinking] = useState<DiveR | null>(null);
  const [base, setBase] = useState(total);
  const [impact, setImpact] = useState<Impact | null>(null);
  const seen = useRef(list.length);

  // a new answer worth 0 points: just a splash
  useEffect(() => {
    if (list.length <= seen.current) return;
    seen.current = list.length;
    const last = list[list.length - 1];
    if (last && last.pts <= 0) setImpact({ at: Date.now(), kind: "miss" });
  }, [list]);

  useEffect(() => {
    const from = camRef.current;
    const to = total;
    if (from === to) return;
    const last = list[list.length - 1];
    const sink = to > from && !!last && last.pts > 0 && Math.abs(from + meters(last.pts) - to) < 1;
    if (sink) {
      setBase(from);
      setSinking(last);
    }
    const dur = sink ? Math.min(4800, 1400 + Math.abs(to - from) * 3.2) : 700;
    const ease = (x: number) => (sink ? 1 - Math.pow(1 - x, 2.4) : 1 - Math.pow(1 - x, 3));
    const t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / dur);
      const v = from + (to - from) * ease(k);
      camRef.current = v;
      setCam(v);
      if (k < 1) raf = requestAnimationFrame(step);
      else if (sink) {
        setSinking(null);
        setImpact({ at: Date.now(), kind: tierOf(last).key as Impact["kind"] });
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [total]);

  return (
    <div className={`relative overflow-hidden rounded-[28px] text-white shadow-[0_5px_0_#061a3d] ${className}`}>
      <OceanScene cam={cam} results={list} questions={[]} sinking={sinking} base={sinking ? base : total} impact={impact} />
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between bg-gradient-to-b from-[#051a3a]/70 to-transparent px-4 pb-5 pt-3">
        <div>
          <p className="text-xs font-bold text-white/70">{t("Deine Tiefe", "Your depth")}</p>
          <p className="font-display text-2xl font-semibold tabular-nums">{nfDe.format(Math.round(cam))} m</p>
        </div>
        <div className="text-right">
          <p className="text-xs font-bold text-white/70">{t("Punkte", "Points")}</p>
          <p className="font-display text-2xl font-semibold tabular-nums">{Math.round(cam / 10)}</p>
        </div>
      </div>
      {children && <div className="absolute inset-x-0 bottom-0 z-20 max-h-[78%] overflow-y-auto p-3 sm:p-4">{children}</div>}
    </div>
  );
}
const nfDe = new Intl.NumberFormat("de-DE");

function TgQuestion({
  st,
  q,
  members,
  me,
  host,
  myAns,
  left,
  onAnswer,
  onForce,
  dive,
}: {
  st: RoomState;
  q: Extract<QView, { kind: "tiefgang" }>;
  members: Record<string, Member>;
  me: string;
  host: boolean;
  myAns: { label: string } | null;
  left: number | null;
  onAnswer: (part: Pick<AnswerMsg, "choice" | "tg" | "daily">, label: string, d?: Omit<DiveR, "i">) => void;
  onForce: () => void;
  dive: DiveR[];
}) {
  const lang = useLang();
  const t = useT();
  const present = Object.keys(members);
  const doneN = present.filter((id) => st.done.includes(id)).length;
  const mineNow = dive.find((r) => r.i === st.i);

  return (
    <div>
      <QHead st={st}>
        {left != null && (
          <span className={`grid h-12 w-12 place-items-center rounded-full border-[3px] border-ink font-display text-xl font-semibold tabular-nums ${left <= 5 ? "bg-bad text-white" : "bg-white"}`} aria-label={t(`${left} Sekunden übrig`, `${left} seconds left`)}>
            {left}
          </span>
        )}
      </QHead>
      <TgStage total={myDepth(st, me, dive)} list={dive} className="mt-3 h-[min(72dvh,640px)] min-h-[500px]">
        {myAns ? (
          <div className="pop rounded-[24px] bg-white/95 p-5 text-ink shadow-[0_6px_0_rgb(0_0_0_/_0.3)]" role="status">
            <p className="font-display font-semibold text-ink/60">{questionText(st, q, lang)}</p>
            {mineNow && mineNow.pts > 0 ? (
              <div className="mt-2 flex items-center gap-4">
                <Creature tier={tierOf(mineNow).key} className={`shrink-0 ${mineNow.perle ? "h-20 w-20" : "h-16 w-16"}`} />
                <div>
                  <p className="inline-block rounded-full px-3 py-0.5 font-display font-semibold" style={{ background: tierOf(mineNow).color }}>
                    {tierName(tierOf(mineNow), lang)}
                  </p>
                  <p className="font-display text-3xl font-semibold text-[#0f4c8a]">+{nfDe.format(meters(mineNow.pts))} m</p>
                  <p className="font-semibold">
                    {ansName(mineNow.answer ?? "", lang)} – {t(`${mineNow.pts} von ${MAX_PTS} Punkten`, `${mineNow.pts} of ${MAX_PTS} points`)}
                  </p>
                </div>
              </div>
            ) : (
              <div className="mt-2 flex items-center gap-4">
                <Creature tier="none" className="h-14 w-14 shrink-0" />
                <p className="font-display text-3xl font-semibold text-bad">0 m</p>
              </div>
            )}
            <p className="mt-3 font-semibold text-muted">
              {t(`Warte auf die anderen … ${doneN} von ${present.length} fertig`, `Waiting for the others … ${doneN} of ${present.length} done`)}
            </p>
          </div>
        ) : (
          <div className="pop" key={"q" + st.i}>
            <div className="rounded-[24px] bg-[#082650]/85 p-5 shadow-[0_6px_0_rgb(0_0_0_/_0.3)] backdrop-blur-sm">
              <h2 className="text-[24px] font-semibold leading-snug sm:text-3xl">{questionText(st, q, lang)}</h2>
              <p className="mt-1 text-sm font-semibold text-white/65">
                {(() => {
                  const tq = tiefgangQ(q.key);
                  return tq ? qHint(tq, lang) : q.hint;
                })()}{" "}
                {t("Seltenere Antworten sinken tiefer.", "Rarer answers sink deeper.")}
              </p>
            </div>
            <div className="mt-3 rounded-[24px] bg-[#082650]/85 p-3 backdrop-blur-sm">
              <TiefgangInput
                qkey={q.key}
                timeUp={left === 0}
                dark
                onDone={(a) =>
                  a
                    ? onAnswer({ tg: { id: a.id } }, a.name, { input: a.name, pts: a.pts, answer: a.name, id: a.id, perle: a.perle })
                    : onAnswer({ tg: null }, t("Keine Antwort", "No answer"), { input: "", pts: 0 })
                }
              />
            </div>
          </div>
        )}
      </TgStage>

      <div className="mt-6">
        <p className="mb-2 font-semibold" aria-live="polite">
          {t(`${doneN} von ${present.length} haben geantwortet`, `${doneN} of ${present.length} have answered`)}
        </p>
        <Players members={members} me={me} done={st.done} />
        {host && doneN < present.length && (
          <button type="button" className="btn-ghost mt-4" onClick={onForce}>
            {t("Nicht mehr warten – Antworten zeigen", "Stop waiting – show answers")}
          </button>
        )}
      </div>
    </div>
  );
}

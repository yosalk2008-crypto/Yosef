"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import Link from "@/components/Link";
import { realtime, tabId } from "@/lib/rt";
import { nameProblem } from "@/lib/leaderboard";
import { localHref, useLang, useT } from "@/lib/i18n";
import { KING } from "@/lib/schach/engine";
import { Board } from "./Board";
import { CopyPgn, MoveList, PlayerBar, fmtClock, pgn, replay, showOutcome, storeName, storedName, useGame, useMoveSound, whyText, type End } from "./common";

type Side = "w" | "b";
export const TIME_CONTROLS = ["0", "3+2", "5+3", "10+0", "15+10"];
/** "10+5": 10 minutes each, plus 5 seconds per move. */
export const tcLabel = (x: string, t: (de: string, en: string) => string) => (x === "0" ? t("Ohne Uhr", "No clock") : x.replace("+", " + "));
const parseTc = (x: string) => {
  if (!x || x === "0") return null;
  const [a, b] = x.split("+");
  return { base: +a * 60000, inc: +(b || 0) * 1000 };
};

/** Shared game state; whoever changes it sends it to everyone (newest version wins). */
type OState = {
  v: number;
  by: string;
  code: string;
  host: string;
  white: string;
  black: string;
  names: Record<string, string>;
  tc: string;
  moves: string[];
  times: [number, number]; // ms left for white / black at the start of the current turn
  end: End | null;
  offer: string; // id of the player offering a draw
  again: string[]; // ids that want a rematch
  pub: boolean;
  n: number; // game number in this room
};
type Member = { name: string; at: number };

const newer = (a: OState, b: OState | null) => !b || a.v > b.v || (a.v === b.v && a.by > b.by);
const stKey = (code: string) => `kt:ch:st:${code}`;

function fresh(code: string, me: string, name: string, cfg: { tc: string; color: Side; pub: boolean }): OState {
  const tc = parseTc(cfg.tc);
  return {
    v: 1,
    by: me,
    code,
    host: me,
    white: cfg.color === "w" ? me : "",
    black: cfg.color === "b" ? me : "",
    names: { [me]: name },
    tc: cfg.tc,
    moves: [],
    times: [tc?.base ?? 0, tc?.base ?? 0],
    end: null,
    offer: "",
    again: [],
    pub: cfg.pub,
    n: 1,
  };
}

/** Only a king left: cannot win on time. */
function onlyKing(moves: string[], side: Side) {
  const p = replay(moves).pos;
  for (let sq = 0; sq < 128; sq++) {
    if (sq & 0x88) continue;
    const x = p.pieceAt(sq);
    if (x && (x > 8 ? "b" : "w") === side && (x & 7) !== KING) return false;
  }
  return true;
}

export function Online({ code }: { code: string }) {
  const t = useT();
  const lang = useLang();
  const [me, setMe] = useState("");
  const [name, setName] = useState("");
  const [nameIn, setNameIn] = useState("");
  const [nameErr, setNameErr] = useState("");
  const [st, setSt] = useState<OState | null>(null);
  const [members, setMembers] = useState<Record<string, Member>>({});
  const [lost, setLost] = useState(false);
  const [now, setNow] = useState(0);
  const [flip, setFlip] = useState<boolean | null>(null);
  const [ask, setAsk] = useState<"" | "resign">("");
  const stRef = useRef<OState | null>(null);
  const chan = useRef<RealtimeChannel | null>(null);
  const turnStart = useRef(0);
  const joinedAt = useRef(Date.now());

  // who am I, and is there a game in this tab already?
  useEffect(() => {
    const id = tabId();
    setMe(id);
    const n = storedName();
    setNameIn(n);
    if (n && !nameProblem(n, lang)) setName(n);
    try {
      const saved = sessionStorage.getItem(stKey(code));
      const cfg = sessionStorage.getItem(`kt:ch:new:${code}`);
      turnStart.current = performance.now();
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

  const send = useCallback((s: OState) => {
    void chan.current?.send({ type: "broadcast", event: "st", payload: s });
  }, []);
  const accept = useCallback((s: OState) => {
    if (!newer(s, stRef.current)) return false;
    if (s.moves.length !== stRef.current?.moves.length) turnStart.current = performance.now();
    stRef.current = s;
    setSt(s);
    try {
      sessionStorage.setItem(stKey(code), JSON.stringify(s));
    } catch {}
    return true;
  }, [code]);
  const commit = useCallback(
    (f: (s: OState) => Partial<OState>) => {
      const cur = stRef.current;
      if (!cur) return;
      const next = { ...cur, ...f(cur), v: cur.v + 1, by: me };
      if (accept(next)) send(next);
    },
    [me, accept, send]
  );

  // realtime channel
  useEffect(() => {
    if (!me || !name) return;
    const c = realtime().channel(`kt:ch:${code}`, { config: { broadcast: { self: false }, presence: { key: me } } });
    chan.current = c;
    c.on("broadcast", { event: "st" }, ({ payload }) => accept(payload as OState));
    c.on("broadcast", { event: "hello" }, () => stRef.current && send(stRef.current));
    c.on("presence", { event: "sync" }, () => {
      const raw = c.presenceState<Member>();
      const m: Record<string, Member> = {};
      for (const k in raw) if (raw[k][0]) m[k] = raw[k][0];
      setMembers(m);
    });
    c.subscribe((s) => {
      if (s !== "SUBSCRIBED") return;
      void c.track({ name, at: joinedAt.current });
      void c.send({ type: "broadcast", event: "hello", payload: {} });
      if (stRef.current) send(stRef.current);
    });
    return () => {
      chan.current = null;
      realtime().removeChannel(c);
    };
  }, [me, name, code, accept, send]);

  // nobody answered: the game does not exist (any more)
  useEffect(() => {
    if (!name || st) return;
    const id = setTimeout(() => !stRef.current && setLost(true), 7000);
    return () => clearTimeout(id);
  }, [name, st]);

  // host: give the free seat to the first guest, free it again if the guest leaves before the first move
  useEffect(() => {
    if (!st || st.host !== me || st.end) return;
    const free = !st.white ? "white" : !st.black ? "black" : null;
    if (free) {
      const guest = Object.entries(members)
        .filter(([id]) => id !== me && id !== st.white && id !== st.black)
        .sort((a, b) => a[1].at - b[1].at)[0];
      if (guest) commit((s) => ({ [free]: guest[0], names: { ...s.names, [guest[0]]: guest[1].name } }));
      return;
    }
    const guestId = st.white === me ? st.black : st.white;
    if (st.moves.length === 0 && Object.keys(members).length && !members[guestId]) {
      const id = setTimeout(() => {
        const s = stRef.current;
        if (s && s.moves.length === 0 && !s.end) commit(() => (s.white === guestId ? { white: "" } : { black: "" }));
      }, 8000);
      return () => clearTimeout(id);
    }
  }, [st, members, me, commit]);

  // public games are listed in the multiplayer lobby while they wait for an opponent
  const lobbyOn = !!st && st.host === me && st.pub && (!st.white || !st.black) && !st.end;
  useEffect(() => {
    if (!lobbyOn) return;
    const c = realtime().channel("kt:lobby", { config: { presence: { key: code } } });
    c.on("presence", { event: "sync" }, () => {});
    c.subscribe((s) => s === "SUBSCRIBED" && c.track({ code, title: name, game: "schach", players: 1, phase: "lobby" }));
    return () => {
      realtime().removeChannel(c);
    };
  }, [lobbyOn, code, name]);

  const moves = st?.moves ?? [];
  const g = useGame(moves);
  useMoveSound(g, moves.length);
  const my: Side | null = st ? (st.white === me ? "w" : st.black === me ? "b" : null) : null;
  const opp: Side | null = my === "w" ? "b" : my === "b" ? "w" : null;
  const oppId = st && opp ? (opp === "w" ? st.white : st.black) : "";
  const turn: Side = g.pos.side ? "b" : "w";
  const tc = st ? parseTc(st.tc) : null;
  const seated = !!st && !!st.white && !!st.black;
  const running = !!tc && !!st && !st.end && seated && moves.length >= 2;
  const oppOnline = !!oppId && !!members[oppId];
  const offlineSince = useRef(0);
  if (oppOnline || !oppId) offlineSince.current = 0;
  else if (!offlineSince.current && Object.keys(members).length) offlineSince.current = Date.now();

  // clock tick
  useEffect(() => {
    if (!running && !(st && !st.end && oppId && !oppOnline)) return;
    const id = setInterval(() => setNow(performance.now()), running ? 100 : 1000);
    return () => clearInterval(id);
  }, [running, st, oppId, oppOnline]);

  const left = (side: Side) => {
    if (!st || !tc) return 0;
    const base = st.times[side === "w" ? 0 : 1];
    return running && side === turn ? base - ((now || performance.now()) - turnStart.current) : base;
  };

  // flag: my own time runs out (I lose), or the opponent’s runs out and they are gone
  const flagged = useRef("");
  useEffect(() => {
    if (!running || !st || !my) return;
    const l = left(turn);
    const key = `${st.n}:${moves.length}`;
    if (flagged.current === key) return;
    if ((turn === my && l <= 0) || (turn !== my && l < -2500)) {
      flagged.current = key;
      const winner: Side = turn === "w" ? "b" : "w";
      const draw = onlyKing(moves, winner);
      commit(() => ({ end: { res: draw ? "1/2-1/2" : winner === "w" ? "1-0" : "0-1", why: "time" }, times: turn === "w" ? [0, st.times[1]] : [st.times[0], 0] }));
    }
  }); // eslint-disable-line react-hooks/exhaustive-deps

  // result animation once per game
  useEffect(() => {
    if (!st?.end || !my) return;
    const k = `kt:ch:shown:${code}:${st.n}`;
    try {
      if (sessionStorage.getItem(k)) return;
      sessionStorage.setItem(k, "1");
    } catch {}
    if (st.end.res === "1/2-1/2") return;
    const won = (st.end.res === "1-0") === (my === "w");
    const other = st.names[oppId] || t("Gegner", "Opponent");
    showOutcome({ win: won, title: won ? t("Gewonnen!", "You won!") : t("Verloren", "You lost"), sub: `${whyText(st.end.why, t)} · ${t("gegen", "vs")} ${other}` });
  }, [st?.end, st?.n]); // eslint-disable-line react-hooks/exhaustive-deps

  const play = (uci: string) => {
    const s = stRef.current;
    if (!s || !my || s.end || !seated) return;
    const gg = replay([...s.moves, uci]);
    if (gg.ok !== s.moves.length + 1) return;
    const idx = my === "w" ? 0 : 1;
    const times: [number, number] = [...s.times];
    if (tc && s.moves.length >= 2) times[idx] = times[idx] - (performance.now() - turnStart.current) + tc.inc;
    if (tc && times[idx] <= 0) return;
    const end: End | null = gg.status.over ? { res: gg.status.result!, why: gg.status.reason! } : null;
    commit(() => ({ moves: [...s.moves, uci], times, end, offer: "" }));
  };
  const resign = () => my && commit(() => ({ end: { res: my === "w" ? "0-1" : "1-0", why: "resign" }, offer: "" }));
  const claim = () => my && commit(() => ({ end: { res: my === "w" ? "1-0" : "0-1", why: "abandon" }, offer: "" }));
  const offerDraw = () => commit(() => ({ offer: me }));
  const answerDraw = (yes: boolean) => commit(() => (yes ? { end: { res: "1/2-1/2", why: "agreed" }, offer: "" } : { offer: "" }));
  const rematch = () =>
    commit((s) => {
      const again = s.again.includes(me) ? s.again : [...s.again, me];
      if (!(again.includes(s.white) && again.includes(s.black))) return { again };
      const base = parseTc(s.tc)?.base ?? 0;
      return { white: s.black, black: s.white, moves: [], times: [base, base], end: null, offer: "", again: [], n: s.n + 1 };
    });
  const leave = () => {
    try {
      sessionStorage.removeItem(stKey(code));
      sessionStorage.removeItem(`kt:ch:new:${code}`);
    } catch {}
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
        <h1 className="text-[32px] font-semibold leading-tight sm:text-[40px]">{t("Schach online", "Online chess")}</h1>
        <p className="mt-2 text-lg text-muted">
          {t("Du wurdest zur Partie", "You’ve been invited to game")} <strong className="font-display text-ink">{code}</strong>
          {t(" eingeladen. Gib deinen Namen ein.", ". Enter your name.")}
        </p>
        <label className="mt-6 block">
          <span className="mb-1.5 block font-display text-lg font-semibold">{t("Dein Name", "Your name")}</span>
          <input
            className="input"
            value={nameIn}
            maxLength={20}
            autoComplete="nickname"
            placeholder={t("z. B. Sam", "e.g. Sam")}
            onChange={(e) => { setNameIn(e.target.value); setNameErr(""); }}
            onKeyDown={(e) => e.key === "Enter" && submitName()}
          />
        </label>
        <button type="button" className="btn-primary mt-4" onClick={submitName}>
          {t("Partie beitreten", "Join game")}
        </button>
        {nameErr && <p className="mt-3 font-semibold text-bad" role="alert">{nameErr}</p>}
      </div>
    );

  if (!st)
    return (
      <div className="mx-auto max-w-xl px-4 pb-16 pt-10 text-center">
        {lost ? (
          <>
            <h1 className="text-3xl font-semibold">{t("Partie nicht gefunden", "Game not found")}</h1>
            <p className="mt-2 text-muted">{t(`Zur Partie ${code} ist gerade niemand verbunden. Vielleicht hat der Ersteller sie geschlossen.`, `Nobody is connected to game ${code} right now. Maybe its creator closed it.`)}</p>
            <Link href="/schach" className="btn-primary mt-6">{t("Zum Schach-Menü", "Chess menu")}</Link>
          </>
        ) : (
          <p className="text-lg font-semibold text-muted">{t("Verbinde mit der Partie …", "Connecting to the game …")}</p>
        )}
      </div>
    );

  const link = typeof window !== "undefined" ? `${location.origin}${localHref(lang, `/schach?code=${code}`)}` : "";
  const flipped = flip ?? my === "b";
  const top: Side = flipped ? "w" : "b";
  const bottom: Side = top === "w" ? "b" : "w";
  const nameOf = (s: Side) => {
    const id = s === "w" ? st.white : st.black;
    return id ? (id === me ? `${st.names[id] || name} (${t("du", "you")})` : st.names[id] || t("Gegner", "Opponent")) : t("Wartet auf Gegner …", "Waiting for opponent …");
  };
  const badge = (s: Side) => {
    const id = s === "w" ? st.white : st.black;
    if (!id || id === me) return null;
    return <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${members[id] ? "bg-ok" : "bg-edge"}`} title={members[id] ? "online" : "offline"} />;
  };
  const end = st.end;
  const won = end && my ? (end.res === "1-0") === (my === "w") : false;
  const canClaim = !end && my && oppId && !oppOnline && moves.length > 0 && offlineSince.current && Date.now() - offlineSince.current > 30000;
  const lowAt = tc ? Math.min(20000, tc.base * 0.1) : 0;

  return (
    <div className="mx-auto max-w-5xl px-3 pb-14 pt-4 sm:px-4 sm:pt-8">
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_330px]">
        <div className="mx-auto w-full" style={{ maxWidth: "max(300px, min(640px, calc(100svh - 190px)))" }}>
          <PlayerBar name={nameOf(top)} color={top} caps={g.caps} active={seated && !end && turn === top} clock={tc ? fmtClock(left(top)) : undefined} low={left(top) < lowAt} badge={badge(top)} />
          <Board pos={g.pos} ply={moves.length} flip={flipped} movable={!end && seated ? my : null} last={moves[moves.length - 1] ?? null} onMove={play} />
          <PlayerBar name={nameOf(bottom)} color={bottom} caps={g.caps} active={seated && !end && turn === bottom} clock={tc ? fmtClock(left(bottom)) : undefined} low={left(bottom) < lowAt} badge={badge(bottom)} />
        </div>

        <aside className="grid gap-4">
          {!seated ? (
            <div className="card p-5">
              <p className="font-display text-2xl font-semibold">{my ? t("Warte auf deinen Gegner", "Waiting for your opponent") : t("Du trittst bei …", "Joining …")}</p>
              {my && (
                <>
                  <p className="mt-1 text-muted">{t("Schick ihm diesen Code oder den Link:", "Send them this code or the link:")}</p>
                  <div className="mt-3 flex gap-1.5">
                    {code.split("").map((ch, i) => (
                      <span key={i} className="grid h-12 w-10 place-items-center rounded-xl bg-paper font-display text-2xl font-semibold" style={{ boxShadow: "0 3px 0 var(--color-edge)" }}>
                        {ch}
                      </span>
                    ))}
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <ShareButton link={link} />
                  </div>
                  <p className="mt-4 text-sm text-muted">
                    {tcLabel(st.tc, t)} · {t("du spielst", "you play")} {my === "w" ? t("Weiß", "White") : t("Schwarz", "Black")}
                    {st.pub ? ` · ${t("steht in der Lobby", "listed in the lobby")}` : ""}
                  </p>
                </>
              )}
            </div>
          ) : (
            <div className="card p-5">
              {end ? (
                <>
                  <p className="font-display text-3xl font-semibold">{end.res === "1/2-1/2" ? t("Remis", "Draw") : my ? (won ? t("Gewonnen!", "You won!") : t("Verloren", "You lost")) : end.res === "1-0" ? t("Weiß gewinnt", "White wins") : t("Schwarz gewinnt", "Black wins")}</p>
                  <p className="mt-1 text-muted">{whyText(end.why, t)}</p>
                  {my && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button type="button" className="btn-primary" disabled={st.again.includes(me)} onClick={rematch}>
                        {st.again.includes(me) ? t("Warte auf Gegner …", "Waiting for opponent …") : st.again.includes(oppId) ? t("Revanche annehmen", "Accept rematch") : t("Revanche", "Rematch")}
                      </button>
                    </div>
                  )}
                  {my && st.again.includes(oppId) && !st.again.includes(me) && <p className="mt-2 text-sm font-semibold text-ok">{t("Dein Gegner will eine Revanche.", "Your opponent wants a rematch.")}</p>}
                </>
              ) : (
                <>
                  <p className="font-display text-2xl font-semibold">
                    {!my ? t("Du schaust zu", "You are watching") : turn === my ? (g.pos.inCheck() ? t("Schach! Du bist am Zug", "Check! Your move") : t("Du bist am Zug", "Your move")) : t("Gegner ist am Zug", "Opponent’s move")}
                  </p>
                  {my && oppId && !oppOnline && <p className="mt-1 font-semibold text-bad">{t("Dein Gegner ist gerade offline.", "Your opponent is offline right now.")}</p>}
                  {tc && moves.length < 2 && <p className="mt-1 text-muted">{t("Die Uhr läuft ab dem zweiten Zug.", "The clock starts after the first two moves.")}</p>}
                  {my && st.offer && st.offer !== me && (
                    <div className="mt-3 rounded-2xl bg-brand-soft p-3">
                      <p className="font-semibold">{t("Dein Gegner bietet Remis an.", "Your opponent offers a draw.")}</p>
                      <div className="mt-2 flex gap-2">
                        <button type="button" className="btn-primary !min-h-10" onClick={() => answerDraw(true)}>{t("Annehmen", "Accept")}</button>
                        <button type="button" className="btn-ghost !min-h-10" onClick={() => answerDraw(false)}>{t("Ablehnen", "Decline")}</button>
                      </div>
                    </div>
                  )}
                  {my && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button type="button" className="btn-ghost" disabled={st.offer === me} onClick={offerDraw}>
                        ½ {st.offer === me ? t("Remis angeboten", "Draw offered") : t("Remis anbieten", "Offer draw")}
                      </button>
                      {ask === "resign" ? (
                        <button type="button" className="btn-ghost !bg-bad !text-white" onClick={() => { setAsk(""); resign(); }}>
                          {t("Wirklich aufgeben?", "Really resign?")}
                        </button>
                      ) : (
                        <button type="button" className="btn-ghost" onClick={() => { setAsk("resign"); setTimeout(() => setAsk(""), 4000); }}>
                          ⚑ {t("Aufgeben", "Resign")}
                        </button>
                      )}
                      {canClaim ? (
                        <button type="button" className="btn-primary" onClick={claim}>
                          {t("Sieg beanspruchen", "Claim victory")}
                        </button>
                      ) : null}
                    </div>
                  )}
                </>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className="btn-ghost" onClick={() => setFlip(!flipped)}>
                  ⇅ {t("Drehen", "Flip")}
                </button>
              </div>
            </div>
          )}
          <div className="card p-4">
            <div className="mb-2 flex items-center justify-between px-1">
              <h2 className="font-display text-lg font-semibold">{t("Züge", "Moves")}</h2>
              {moves.length > 0 && <CopyPgn text={pgn(g.sans, st.names[st.white] || "?", st.names[st.black] || "?", end?.res ?? "*")} />}
            </div>
            <MoveList sans={g.sans} className="max-h-[30vh] min-h-24 lg:max-h-[40vh]" />
            <p className="mt-2 px-1 text-sm text-muted">
              {t("Partie", "Game")} {code} · {tcLabel(st.tc, t)}
            </p>
          </div>
          <Link href="/schach" className="btn-ghost" onClick={leave}>
            ← {t("Partie verlassen", "Leave game")}
          </Link>
        </aside>
      </div>
    </div>
  );
}

function ShareButton({ link }: { link: string }) {
  const t = useT();
  const [ok, setOk] = useState(false);
  return (
    <>
      <button
        type="button"
        className="btn-primary"
        onClick={() => {
          navigator.clipboard?.writeText(link).then(() => {
            setOk(true);
            setTimeout(() => setOk(false), 1800);
          });
        }}
      >
        {ok ? t("Link kopiert ✓", "Link copied ✓") : t("Link kopieren", "Copy link")}
      </button>
      {typeof navigator !== "undefined" && "share" in navigator && (
        <button type="button" className="btn-ghost" onClick={() => navigator.share({ title: t("Schach auf Koshertrivia", "Chess on Koshertrivia"), url: link }).catch(() => {})}>
          {t("Teilen", "Share")}
        </button>
      )}
    </>
  );
}

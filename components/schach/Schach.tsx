"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "@/components/Link";
import { LEVELS, botMove } from "@/lib/schach/engine";
import { cleanCode, isChessCode, newChessCode } from "@/lib/rt";
import { nameProblem } from "@/lib/leaderboard";
import { localHref, useLang, useT } from "@/lib/i18n";
import { Board } from "./Board";
import { Piece } from "./Pieces";
import { CopyPgn, MoveList, PlayerBar, pgn, replay, showOutcome, storeName, storedName, useGame, useMoveSound, whyText, type End } from "./common";
import { Online, TIME_CONTROLS, tcLabel } from "./Online";

type Side = "w" | "b";
type BotSave = { level: number; color: Side; moves: string[]; end?: End | null };
const SAVE_KEY = "kt:schach:bot";
const WINS_KEY = "kt:schach:siege";

function load<T>(k: string): T | null {
  try {
    const v = localStorage.getItem(k);
    return v ? (JSON.parse(v) as T) : null;
  } catch {
    return null;
  }
}
function save(k: string, v: unknown) {
  try {
    if (v == null) localStorage.removeItem(k);
    else localStorage.setItem(k, JSON.stringify(v));
  } catch {}
}

export function Schach() {
  const params = useSearchParams();
  const code = cleanCode(params.get("code") || "");
  const [game, setGame] = useState<{ g: BotSave; n: number } | null>(null);
  const play = (g: BotSave) => setGame((x) => ({ g, n: (x?.n ?? 0) + 1 }));
  if (isChessCode(code)) return <Online key={code} code={code} />;
  if (game) return <BotGame key={game.n} init={game.g} onExit={() => setGame(null)} onNew={play} />;
  return <Menu onBot={play} online={params.get("neu") === "online"} />;
}

// ======================================================================
// Menü
// ======================================================================

function Chips<T extends string | number>({ value, set, opts }: { value: T; set: (v: T) => void; opts: { v: T; label: React.ReactNode }[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {opts.map((o) => (
        <button key={String(o.v)} type="button" className="chip" aria-pressed={value === o.v} onClick={() => set(o.v)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Menu({ onBot, online }: { onBot: (g: BotSave) => void; online: boolean }) {
  const t = useT();
  const lang = useLang();
  const router = useRouter();
  const [level, setLevel] = useState(2);
  const [color, setColor] = useState<Side | "r">("w");
  const [saved, setSaved] = useState<BotSave | null>(null);
  const [wins, setWins] = useState<Record<number, number>>({});
  const [name, setName] = useState("");
  const [tc, setTc] = useState("10+0");
  const [oColor, setOColor] = useState<Side | "r">("r");
  const [pub, setPub] = useState(false);
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  const onlineRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const s = load<BotSave>(SAVE_KEY);
    if (s && s.moves.length && !s.end) setSaved(s);
    setWins(load<Record<number, number>>(WINS_KEY) ?? {});
    setName(storedName());
    const lv = load<number>("kt:schach:stufe");
    if (lv) setLevel(lv);
    if (online) setTimeout(() => onlineRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 100);
  }, [online]);

  const startBot = () => {
    const c: Side = color === "r" ? (Math.random() < 0.5 ? "w" : "b") : color;
    save("kt:schach:stufe", level);
    onBot({ level, color: c, moves: [] });
  };
  const nameErr = () => (name.trim() ? nameProblem(name, lang) : t("Gib zuerst deinen Namen ein.", "Enter your name first."));
  const create = () => {
    const p = nameErr();
    if (p) return setErr(p);
    storeName(name.trim());
    const c = newChessCode();
    try {
      sessionStorage.setItem(`kt:ch:new:${c}`, JSON.stringify({ tc, color: oColor === "r" ? (Math.random() < 0.5 ? "w" : "b") : oColor, pub }));
    } catch {}
    router.push(localHref(lang, `/schach?code=${c}`));
  };
  const join = () => {
    const p = nameErr();
    if (p) return setErr(p);
    if (!isChessCode(code)) return setErr(t("Ein Schach-Code hat 5 Zeichen und beginnt mit S, zum Beispiel SK7QX.", "A chess code has 5 characters and starts with S, e.g. SK7QX."));
    storeName(name.trim());
    router.push(localHref(lang, `/schach?code=${code}`));
  };

  return (
    <div className="mx-auto max-w-4xl px-4 pb-16 pt-6 sm:pt-10">
      <div className="flex items-center gap-4">
        <div className="hidden h-20 w-20 shrink-0 sm:block">
          <Piece p={2} className="h-full w-full" />
        </div>
        <div>
          <h1 className="text-[34px] font-semibold leading-tight sm:text-[46px]">{t("Schach", "Chess")}</h1>
          <p className="mt-1 text-lg text-muted">{t("Gegen Bots in fünf Stufen oder live gegen einen Freund.", "Against bots in five levels or live against a friend.")}</p>
        </div>
      </div>

      <div className="mt-7 grid gap-5 md:grid-cols-2">
        <section className="card flex flex-col p-5 sm:p-6">
          <h2 className="text-2xl font-semibold">{t("Gegen den Bot", "Against the bot")}</h2>
          <p className="mt-1 text-muted">{t("Der Bot rechnet im Browser. Ab „Mittel“ kennt er Eröffnungen.", "The bot thinks in your browser. From “Medium” on it knows openings.")}</p>
          <h3 className="mb-2 mt-5 font-display text-lg font-semibold">{t("Stufe", "Level")}</h3>
          <div className="grid gap-2">
            {LEVELS.map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => setLevel(l.id)}
                className={`flex items-center gap-3 rounded-2xl px-4 py-2.5 text-left transition-colors ${level === l.id ? "bg-ink text-white" : "bg-paper hover:bg-surface"}`}
              >
                <span className="flex gap-0.5" aria-hidden>
                  {[1, 2, 3, 4, 5].map((k) => (
                    <span key={k} className={`h-2.5 w-2.5 rounded-full ${k <= l.id ? (level === l.id ? "bg-warn" : "bg-orange") : level === l.id ? "bg-white/25" : "bg-edge"}`} />
                  ))}
                </span>
                <span className="flex-1 font-display text-lg font-semibold">{t(l.de, l.en)}</span>
                {wins[l.id] ? <span className={`text-sm font-bold ${level === l.id ? "text-white/80" : "text-ok"}`}>✓ {wins[l.id]}× {t("besiegt", "beaten")}</span> : null}
              </button>
            ))}
          </div>
          <h3 className="mb-2 mt-5 font-display text-lg font-semibold">{t("Deine Farbe", "Your colour")}</h3>
          <Chips value={color} set={setColor} opts={[{ v: "w", label: t("Weiß", "White") }, { v: "r", label: t("Zufall", "Random") }, { v: "b", label: t("Schwarz", "Black") }]} />
          <div className="mt-6 flex flex-wrap gap-2">
            <button type="button" className="btn-primary" onClick={startBot}>
              {t("Partie starten", "Start game")}
            </button>
            {saved && (
              <button type="button" className="btn-ghost" onClick={() => onBot(saved)}>
                {t(`Fortsetzen (${LEVELS[saved.level - 1]?.de}, Zug ${Math.ceil(saved.moves.length / 2)})`, `Resume (${LEVELS[saved.level - 1]?.en}, move ${Math.ceil(saved.moves.length / 2)})`)}
              </button>
            )}
          </div>
        </section>

        <section ref={onlineRef} className={`card flex scroll-mt-24 flex-col p-5 sm:p-6 ${online ? "ring-4 ring-brand" : ""}`}>
          <h2 className="text-2xl font-semibold">{t("Online gegen einen Freund", "Online against a friend")}</h2>
          <p className="mt-1 text-muted">{t("Erstelle eine Partie und schick deinem Freund den Code oder Link.", "Create a game and send your friend the code or link.")}</p>
          <label className="mt-5 block">
            <span className="mb-1.5 block font-display text-lg font-semibold">{t("Dein Name", "Your name")}</span>
            <input className="input" value={name} maxLength={20} autoComplete="nickname" placeholder={t("z. B. Sam", "e.g. Sam")} onChange={(e) => { setName(e.target.value); setErr(""); }} />
          </label>
          <h3 className="mb-2 mt-5 font-display text-lg font-semibold">{t("Bedenkzeit", "Time control")} <span className="text-sm font-semibold text-muted">{t("(Minuten + Sekunden pro Zug)", "(minutes + seconds per move)")}</span></h3>
          <Chips value={tc} set={setTc} opts={TIME_CONTROLS.map((x) => ({ v: x, label: tcLabel(x, t) }))} />
          <h3 className="mb-2 mt-5 font-display text-lg font-semibold">{t("Deine Farbe", "Your colour")}</h3>
          <Chips value={oColor} set={setOColor} opts={[{ v: "w", label: t("Weiß", "White") }, { v: "r", label: t("Zufall", "Random") }, { v: "b", label: t("Schwarz", "Black") }]} />
          <label className="mt-4 flex cursor-pointer items-center gap-3 text-[15px] font-semibold">
            <input type="checkbox" className="h-5 w-5 accent-[var(--color-ink)]" checked={pub} onChange={(e) => setPub(e.target.checked)} />
            {t("In der Multiplayer-Lobby zeigen (jeder kann beitreten)", "Show in the multiplayer lobby (anyone can join)")}
          </label>
          <button type="button" className="btn-primary mt-5" onClick={create}>
            {t("Partie erstellen", "Create game")}
          </button>
          <div className="mt-6 border-t-2 border-line pt-5">
            <h3 className="font-display text-lg font-semibold">{t("Mit Code beitreten", "Join with a code")}</h3>
            <div className="mt-2 flex gap-2">
              <input
                className="input min-w-0 flex-1 text-center font-display text-xl uppercase tracking-[0.25em]"
                value={code}
                placeholder="SK7QX"
                aria-label={t("Schach-Code", "Chess code")}
                onChange={(e) => { setCode(cleanCode(e.target.value)); setErr(""); }}
                onKeyDown={(e) => e.key === "Enter" && join()}
              />
              <button type="button" className="btn-ghost" onClick={join}>
                {t("Beitreten", "Join")}
              </button>
            </div>
          </div>
          {err && <p className="mt-3 font-semibold text-bad" role="alert">{err}</p>}
        </section>
      </div>
      <p className="mt-8 text-center text-[15px] text-muted">
        {t("Lieber Quiz mit der ganzen Gruppe? ", "Rather a quiz with the whole group? ")}
        <Link href="/multiplayer" className="font-semibold text-ink underline">
          {t("Zum Multiplayer", "Go to multiplayer")}
        </Link>
      </p>
    </div>
  );
}

// ======================================================================
// Partie gegen den Bot
// ======================================================================

function useBot() {
  const worker = useRef<Worker | null>(null);
  const seq = useRef(0);
  const pending = useRef<Map<number, (u: string) => void>>(new Map());
  useEffect(() => {
    try {
      const w = new Worker(new URL("./bot.worker.ts", import.meta.url));
      w.onmessage = (e: MessageEvent<{ id: number; move: string }>) => {
        const cb = pending.current.get(e.data.id);
        pending.current.delete(e.data.id);
        cb?.(e.data.move);
      };
      worker.current = w;
    } catch {
      worker.current = null;
    }
    return () => worker.current?.terminate();
  }, []);
  const ask = useCallback((moves: string[], level: number) => {
    const id = ++seq.current;
    return new Promise<{ id: number; move: string }>((resolve) => {
      if (worker.current) {
        pending.current.set(id, (move) => resolve({ id, move }));
        worker.current.postMessage({ id, moves, level });
      } else setTimeout(() => resolve({ id, move: botMove(moves, level).move }), 30);
    });
  }, []);
  const cancel = useCallback(() => {
    seq.current++;
  }, []);
  return { ask, cancel, current: () => seq.current };
}

function BotGame({ init, onExit, onNew }: { init: BotSave; onExit: () => void; onNew: (g: BotSave) => void }) {
  const t = useT();
  const { level, color } = init;
  const lv = LEVELS.find((l) => l.id === level) ?? LEVELS[1];
  const [moves, setMoves] = useState<string[]>(init.moves);
  const [resigned, setResigned] = useState<End | null>(init.end ?? null);
  const [flip, setFlip] = useState(color === "b");
  const [thinking, setThinking] = useState(false);
  const [askResign, setAskResign] = useState(false);
  const g = useGame(moves);
  const bot = useBot();
  useMoveSound(g, moves.length);

  const turn: Side = g.pos.side ? "b" : "w";
  const end: End | null = resigned ?? (g.status.over ? { res: g.status.result!, why: g.status.reason! } : null);

  useEffect(() => save(SAVE_KEY, { level, color, moves, end }), [level, color, moves, end]);

  // bot’s turn
  useEffect(() => {
    if (end || turn === color) return;
    let live = true;
    setThinking(true);
    const t0 = performance.now();
    const minWait = 350 + Math.random() * (level <= 2 ? 700 : 300);
    bot.ask(moves, level).then(({ id, move }) => {
      const wait = Math.max(0, minWait - (performance.now() - t0));
      setTimeout(() => {
        if (!live || id !== bot.current()) return;
        setThinking(false);
        if (move) setMoves((m) => [...m, move]);
      }, wait);
    });
    return () => {
      live = false;
      bot.cancel();
      setThinking(false);
    };
  }, [moves, turn, color, end, level]); // eslint-disable-line react-hooks/exhaustive-deps

  // result: animation and statistics once per game
  const shown = useRef(!!init.end || (init.moves.length > 0 && replay(init.moves).status.over));
  useEffect(() => {
    if (!end || shown.current) return;
    shown.current = true;
    const won = (end.res === "1-0" && color === "w") || (end.res === "0-1" && color === "b");
    const draw = end.res === "1/2-1/2";
    if (won) {
      const w = load<Record<number, number>>(WINS_KEY) ?? {};
      w[level] = (w[level] ?? 0) + 1;
      save(WINS_KEY, w);
    }
    if (!draw) showOutcome({ win: won, title: won ? t("Gewonnen!", "You won!") : t("Verloren", "You lost"), sub: `${whyText(end.why, t)} · ${t("Bot", "Bot")} ${t(lv.de, lv.en)}` });
  }, [end]); // eslint-disable-line react-hooks/exhaustive-deps

  const undo = () => {
    bot.cancel();
    setThinking(false);
    setResigned(null);
    shown.current = false;
    setMoves((m) => {
      const n = m.length - (turn === color ? 2 : 1);
      return m.slice(0, Math.max(color === "b" ? 1 : 0, n));
    });
  };
  const canUndo = moves.length > (color === "b" ? 1 : 0);

  const me = t("Du", "You");
  const botName = `Bot · ${t(lv.de, lv.en)}`;
  const top = flip ? "w" : "b";
  const nameOf = (s: Side) => (s === color ? me : botName);
  const won = end && ((end.res === "1-0" && color === "w") || (end.res === "0-1" && color === "b"));

  return (
    <div className="mx-auto max-w-5xl px-3 pb-14 pt-4 sm:px-4 sm:pt-8">
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_330px]">
        <div className="mx-auto w-full" style={{ maxWidth: "max(300px, min(640px, calc(100svh - 190px)))" }}>
          <PlayerBar name={nameOf(top)} color={top} caps={g.caps} active={!end && turn === top} sub={top !== color && thinking ? t("denkt nach …", "thinking …") : undefined} />
          <Board pos={g.pos} ply={moves.length} flip={flip} movable={end ? null : color} last={moves[moves.length - 1] ?? null} onMove={(u) => setMoves((m) => [...m, u])} />
          <PlayerBar name={nameOf(top === "w" ? "b" : "w")} color={top === "w" ? "b" : "w"} caps={g.caps} active={!end && turn !== top} sub={top === color && thinking ? t("denkt nach …", "thinking …") : undefined} />
        </div>

        <aside className="grid gap-4">
          <div className="card p-5">
            {end ? (
              <>
                <p className="font-display text-3xl font-semibold">{end.res === "1/2-1/2" ? t("Remis", "Draw") : won ? t("Gewonnen!", "You won!") : t("Verloren", "You lost")}</p>
                <p className="mt-1 text-muted">{whyText(end.why, t)}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" className="btn-primary" onClick={() => onNew({ level, color: color === "w" ? "b" : "w", moves: [] })}>
                    {t("Nochmal (Farben tauschen)", "Again (swap colours)")}
                  </button>
                  <button type="button" className="btn-ghost" onClick={onExit}>
                    {t("Andere Stufe", "Other level")}
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="font-display text-2xl font-semibold">{turn === color ? (g.pos.inCheck() ? t("Schach! Du bist am Zug", "Check! Your move") : t("Du bist am Zug", "Your move")) : t("Der Bot denkt nach …", "The bot is thinking …")}</p>
                <p className="mt-1 text-muted">{t(`Bot-Stufe: ${lv.de}. Du spielst ${color === "w" ? "Weiß" : "Schwarz"}.`, `Bot level: ${lv.en}. You play ${color === "w" ? "White" : "Black"}.`)}</p>
              </>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" className="btn-ghost" disabled={!canUndo} onClick={undo}>
                ↶ {t("Zug zurück", "Take back")}
              </button>
              <button type="button" className="btn-ghost" onClick={() => setFlip((f) => !f)}>
                ⇅ {t("Drehen", "Flip")}
              </button>
              {!end &&
                (askResign ? (
                  <button type="button" className="btn-ghost !bg-bad !text-white" onClick={() => { setAskResign(false); setResigned({ res: color === "w" ? "0-1" : "1-0", why: "resign" }); }}>
                    {t("Wirklich aufgeben?", "Really resign?")}
                  </button>
                ) : (
                  <button type="button" className="btn-ghost" onClick={() => { setAskResign(true); setTimeout(() => setAskResign(false), 4000); }}>
                    ⚑ {t("Aufgeben", "Resign")}
                  </button>
                ))}
            </div>
          </div>
          <div className="card p-4">
            <div className="mb-2 flex items-center justify-between px-1">
              <h2 className="font-display text-lg font-semibold">{t("Züge", "Moves")}</h2>
              {moves.length > 0 && <CopyPgn text={pgn(g.sans, color === "w" ? me : botName, color === "b" ? me : botName, end?.res ?? "*")} />}
            </div>
            <MoveList sans={g.sans} className="max-h-[34vh] min-h-24 lg:max-h-[46vh]" />
          </div>
          <button type="button" className="btn-ghost" onClick={onExit}>
            ← {t("Zum Schach-Menü", "Back to chess menu")}
          </button>
        </aside>
      </div>
    </div>
  );
}

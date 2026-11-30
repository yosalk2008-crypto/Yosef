"use client";

import { useMemo, useState } from "react";
import { ALL_COUNTRIES, BY_ID_ALL as BY_ID, COUNTRIES, flagUrl, type Country } from "@/lib/data/countries";
import { dayNumber } from "@/lib/daily";
import { TEMPERATUR } from "@/lib/data/temperatur";
import { makeRng } from "@/lib/rng";
import { useDaily } from "@/lib/useDaily";
import { GameShell, ResultCard } from "../GameShell";
import { SolutionRow, Solutions } from "../Solutions";
import { Picker } from "../Picker";
import { useLang, useT } from "@/lib/i18n";
import { cCap, cName, contName } from "@/lib/data/countries";

const MAX = 8;
const POOL = COUNTRIES.filter((c) => c.pop != null && c.gdppc != null && (c.pop ?? 0) >= 100000);

export function pickTarget(day: string): Country {
  return makeRng(`${day}:laenderjagd`).pick(POOL);
}

/** extra: chose "keep guessing" after the 8 official tries; revealed: chose "show result". */
type S = { guesses: string[]; gaveUp?: boolean; extra?: boolean; revealed?: boolean };

/** The three yes/no checks of a guess against the target: same continent, same landlocked status, neighbour. */
function checks(g: Country, t: Country) {
  const hit = g.id === t.id;
  return {
    cont: hit || g.cont === t.cont,
    land: hit || g.landlocked === t.landlocked,
    nb: hit || (BY_ID[t.id] ?? t).borders.includes(g.id),
  };
}
const sq = (ok: boolean) => (ok ? "🟩" : "🟥");

export function Laenderjagd() {
  const { day, isToday, loaded, saved, persist } = useDaily<S>("laenderjagd");
  const lang = useLang();
  const t = useT();
  const target = useMemo(() => pickTarget(day), [day]);
  const [local, setLocal] = useState<S | null>(null);
  const st = local ?? saved?.state ?? { guesses: [] };
  const guesses = (st.guesses ?? []).filter((g) => BY_ID[g]);
  // The official result only looks at the first 8 tries; after that you may keep guessing just for yourself.
  const won = guesses.slice(0, MAX).includes(target.id);
  const foundLate = !won && guesses.includes(target.id);
  const over = won || foundLate || !!st.gaveUp || !!st.revealed; // game finished, show the result
  const choosing = !over && guesses.length >= MAX && !st.extra; // 8 tries used: keep guessing or show result?
  const playing = !over && !choosing;

  const options = useMemo(() => ALL_COUNTRIES.map((c) => ({ id: c.id, label: cName(c, lang), alt: [...c.alt, c.n] })), [lang]);

  const save = (next: string[], flags: Omit<S, "guesses"> = {}) => {
    const state: S = { guesses: next, ...flags };
    setLocal(state);
    const isWin = next.slice(0, MAX).includes(target.id);
    const done = isWin || !!flags.gaveUp || next.length >= MAX;
    const share =
      `${t("Länderjagd", "Country Hunt")} #${dayNumber(day)} · ${isWin ? next.length : "X"}/${MAX}\n` +
      next
        .slice(0, MAX)
        .map((g) => {
          const c = checks(BY_ID[g], target);
          return g === target.id ? "🟩🟩🟩 🎯" : sq(c.cont) + sq(c.land) + sq(c.nb);
        })
        .join("\n");
    persist({
      done,
      won: isWin,
      score: isWin ? MAX + 1 - next.length : 0,
      max: MAX,
      label: done ? (isWin ? `${next.length}/${MAX}` : `X/${MAX}`) : `${next.length}/${MAX}`,
      share,
      state,
    });
  };
  const flags = { extra: st.extra, revealed: st.revealed };
  const guess = (id: string) => {
    if (!playing || guesses.includes(id)) return;
    save([...guesses, id], flags);
  };

  return (
    <GameShell
      game="laenderjagd"
      day={day}
      isToday={isToday}
      rules={
        <>
          {lang === "en" ? (
            <>
              <p>
                Guess the country in at most <strong>{MAX} tries</strong>.
              </p>
              <p>
                After each guess you see whether the country is on the same <strong>continent</strong>, whether it is <strong>landlocked</strong> just like
                your guess (or not) and whether your guess is a <strong>neighbour</strong> of the country. Green means: correct.
              </p>
              <p>Below, arrows show whether the country is warmer or colder (average yearly temperature) and has more or less population and area.</p>
            </>
          ) : (
            <>
              <p>
                Errate das gesuchte Land in höchstens <strong>{MAX} Versuchen</strong>.
              </p>
              <p>
                Nach jedem Tipp siehst du, ob das gesuchte Land auf demselben <strong>Kontinent</strong> liegt, ob es genau wie dein Tipp ein{" "}
                <strong>Binnenstaat</strong> ist (oder eben nicht) und ob dein Tipp ein <strong>Nachbar</strong> des gesuchten Landes ist. Grün heißt: stimmt.
              </p>
              <p>Darunter zeigen Pfeile, ob das gesuchte Land wärmer oder kälter ist (Ø Jahrestemperatur) und mehr oder weniger Einwohner und Fläche hat.</p>
            </>
          )}
        </>
      }
    >
      {!loaded ? (
        <div className="h-64 animate-pulse rounded-2xl bg-line" />
      ) : (
        <>
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-muted">{t("Versuche", "Tries")}</p>
              <p className="font-display text-3xl font-semibold leading-none">
                {Math.min(guesses.length, MAX)}
                <span className="text-lg text-muted"> / {MAX}</span>
                {guesses.length > MAX && <span className="ml-2 text-lg text-muted">+{guesses.length - MAX} {t("extra", "extra")}</span>}
              </p>
            </div>
            {playing && guesses.length > 0 && guesses.length < MAX && (
              <button type="button" onClick={() => save(guesses, { ...flags, gaveUp: true })} className="btn-ghost text-[#b03a3a]">
                {t("Aufgeben", "Give up")}
              </button>
            )}
            {playing && guesses.length >= MAX && (
              <button type="button" onClick={() => save(guesses, { ...flags, revealed: true })} className="btn-ghost">
                {t("Ergebnis anzeigen", "Show result")}
              </button>
            )}
          </div>

          {choosing && (
            <div className="pop mb-5 rounded-2xl border-[3px] border-ink bg-white p-4 shadow-[0_5px_0_#2c2a35] sm:p-5" role="status">
              <p className="font-display text-2xl font-semibold leading-tight">{t("Die 8 Versuche sind vorbei", "Your 8 tries are used up")}</p>
              <p className="mt-1 text-[15px] font-semibold text-ink/75">
                {t(
                  "Für die Wertung zählt das als nicht geschafft. Du kannst aber weiter raten, bis du das Land hast.",
                  "For the score this counts as not solved. But you can keep guessing until you find the country.",
                )}
              </p>
              <div className="mt-4 flex flex-wrap gap-2.5">
                <button type="button" className="btn-primary px-5" onClick={() => save(guesses, { ...flags, extra: true })}>
                  {t("Weiter raten", "Keep guessing")}
                </button>
                <button type="button" className="btn-ghost px-5" onClick={() => save(guesses, { ...flags, revealed: true })}>
                  {t("Ergebnis anzeigen", "Show result")}
                </button>
              </div>
            </div>
          )}

          {playing && (
            <div className="mb-5">
              <Picker options={options} onPick={guess} disabled={guesses} />
            </div>
          )}

          {over && !won && (
            <div className={`pop mb-5 flex items-center gap-4 rounded-2xl border-[3px] border-ink ${foundLate ? "bg-[#e9f6dc]" : "bg-[#fff4d6]"} p-4 shadow-[0_5px_0_#2c2a35] sm:gap-5 sm:p-5`} role="status">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={flagUrl(target.iso2)} alt="" className="h-14 w-auto shrink-0 rounded-lg border-2 border-ink sm:h-20" />
              <div className="min-w-0">
                <p className="text-sm font-bold text-muted sm:text-base">
                  {foundLate ? t(`Gefunden nach ${guesses.length} Versuchen`, `Found after ${guesses.length} tries`) : t("Die Lösung", "The answer")}
                </p>
                <p className="font-display text-[28px] font-semibold leading-tight sm:text-4xl">{cName(target, lang)}</p>
                <p className="mt-0.5 text-[15px] font-semibold text-ink/75">
                  {contName(target.cont, lang)}, {t("Hauptstadt", "capital")} {cCap(target, lang)}
                </p>
              </div>
            </div>
          )}

          <div className="space-y-4">
            {[...guesses].reverse().map((id, k) => (
              <GuessCard key={id} g={BY_ID[id]} t={target} n={guesses.length - k} lang={lang} />
            ))}
          </div>

          {over && (
            <Solutions>
              <SolutionRow
                iso2={target.iso2}
                title={t(`Gesucht war ${target.n}`, `The country was ${target.nEn}`)}
                right={`${contName(target.cont, lang)}, ${t("Hauptstadt", "capital")} ${cCap(target, lang)}`}
                yours={
                  <span className="mt-1 flex flex-wrap gap-1.5">
                    {guesses.map((g) => (
                      <span key={g} className="rounded-full bg-white px-2.5 py-0.5 text-sm font-semibold text-ink">
                        {g === target.id ? "🎯" : "✗"} {cName(BY_ID[g], lang)}
                      </span>
                    ))}
                  </span>
                }
                ok={won}
              />
            </Solutions>
          )}
          {over && (
            <ResultCard
              title={won ? t("Gefunden!", "Found it!") : foundLate ? t("Gefunden – aber nach mehr als 8 Versuchen", "Found – but after more than 8 tries") : t("Leider nicht geschafft", "Not this time")}
              score={won ? `${guesses.length}/${MAX}` : `X/${MAX}`}
              share={saved?.share || ""}
              isToday={isToday}
              current="laenderjagd"
            />
          )}
        </>
      )}
    </GameShell>
  );
}

type L = "de" | "en";
const nf = (v: number, d = 0, lang: L = "de") => new Intl.NumberFormat(lang === "en" ? "en-GB" : "de-DE", { maximumFractionDigits: d, minimumFractionDigits: d }).format(v);
function fmtPop(v: number, lang: L) {
  if (v >= 1e9) return `${nf(v / 1e9, 2, lang)} ${lang === "en" ? "bn" : "Mrd."}`;
  if (v >= 1e6) return `${nf(v / 1e6, 1, lang)} ${lang === "en" ? "m" : "Mio."}`;
  return nf(Math.round(v / 1000) * 1000, 0, lang);
}
function fmtArea(v: number, lang: L) {
  if (v >= 1e6) return `${nf(v / 1e6, 1, lang)} ${lang === "en" ? "m" : "Mio."} km²`;
  if (v >= 1000) return `${nf(Math.round(v / 100) * 100, 0, lang)} km²`;
  return `${nf(v, 0, lang)} km²`;
}

function YesNo({ label, value, ok }: { label: string; value: string; ok: boolean }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl px-2 py-3 text-center text-ink" style={{ background: ok ? "#9fd06f" : "#ef7470" }}>
      <span className="text-xs font-bold sm:text-sm">{label}</span>
      <span className="mt-0.5 font-display text-[15px] font-semibold leading-tight break-words [hyphens:auto] sm:text-xl">{value}</span>
    </div>
  );
}

function Compare({ label, g, t, fmt, lang }: { label: string; g: number | null | undefined; t: number | null | undefined; fmt: (v: number) => string; lang: L }) {
  const known = g != null && t != null;
  const same = known && g === t;
  return (
    <div className={`flex flex-col items-center justify-center rounded-2xl border-2 px-2 py-3 text-center ${same ? "border-[#7bb04c] bg-[#e9f6dc]" : "border-line bg-white"}`}>
      <span className="text-xs font-bold sm:text-sm">{label}</span>
      <span className="mt-0.5 flex items-center gap-1 whitespace-nowrap font-display text-base font-semibold sm:text-xl">
        {g == null ? "–" : fmt(g)}
        {known && !same && (
          <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 sm:h-5 sm:w-5" aria-label={t! > g! ? (lang === "en" ? "country: more" : "gesuchtes Land: mehr") : lang === "en" ? "country: less" : "gesuchtes Land: weniger"} role="img">
            <path d={t! > g! ? "M5 15l7-7 7 7" : "M5 9l7 7 7-7"} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </span>
    </div>
  );
}

function GuessCard({ g, t, n, lang }: { g: Country; t: Country; n: number; lang: L }) {
  const en = lang === "en";
  const c = checks(g, t);
  const hit = g.id === t.id;
  return (
    <div className={`pop card p-3 sm:p-4 ${hit ? "ring-4 ring-[#9fd06f]" : ""}`}>
      <div className="mb-3 flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={flagUrl(g.iso2)} alt="" className="h-8 w-auto rounded-md border border-line sm:h-10" />
        <span className="min-w-0 flex-1 truncate font-display text-xl font-semibold sm:text-2xl">{cName(g, lang)}</span>
        <span className="font-display text-lg font-semibold text-muted">#{n}</span>
      </div>
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <YesNo label={en ? "Continent" : "Kontinent"} value={contName(g.cont, lang)} ok={c.cont} />
        <YesNo label={en ? "Landlocked" : "Binnenstaat"} value={g.landlocked ? (en ? "Yes" : "Ja") : en ? "No" : "Nein"} ok={c.land} />
        <YesNo label={en ? "Neighbour" : "Nachbar"} value={hit ? (en ? "Hit" : "Treffer") : t.borders.includes(g.id) ? (en ? "Yes" : "Ja") : en ? "No" : "Nein"} ok={c.nb} />
        <Compare label={en ? "Ø temperature" : "Ø Temperatur"} g={TEMPERATUR[g.id]} t={TEMPERATUR[t.id]} fmt={(v) => `${nf(v, 1, lang)} °C`} lang={lang} />
        <Compare label={en ? "Population" : "Bevölkerung"} g={g.pop} t={t.pop} fmt={(v) => fmtPop(v, lang)} lang={lang} />
        <Compare label={en ? "Area" : "Fläche"} g={g.area} t={t.area} fmt={(v) => fmtArea(v, lang)} lang={lang} />
      </div>
    </div>
  );
}

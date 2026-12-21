import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "@/components/Link";
import type { Lang } from "@/lib/i18n";
import { tr } from "@/lib/tr";
import { ROCKET_FOOTBALL_ENABLED } from "@/lib/turboball/flag";

export const meta = (lang: Lang): Metadata => {
  const t = tr(lang);
  return {
    title: ROCKET_FOOTBALL_ENABLED ? t("Andere Spiele – Schach, Meme-Partyspiel, Auto-Fußball und Kart-Rennen", "Other games – chess, meme party game, car soccer and kart racing") : t("Andere Spiele – Schach, Meme-Partyspiel und Kart-Rennen online", "Other games – chess, meme party game and kart racing online"),
    description: ROCKET_FOOTBALL_ENABLED
      ? t("Schach, die Meme-Schmiede (Meme-Partyspiel), Cart Race (Kart-Rennen mit Items) und Rocket Football (Auto-Fußball) im Browser, gegen Bots oder online mit Freunden.", "Chess, Meme Forge (meme party game), Cart Race (kart racing with items) and Rocket Football (car soccer) in your browser, against bots or online with friends.")
      : t("Schach, die Meme-Schmiede (Meme-Partyspiel) und Cart Race (Kart-Rennen mit Items) im Browser, gegen Bots oder online mit Freunden.", "Chess, Meme Forge (meme party game) and Cart Race (kart racing with items) in your browser, against bots or online with friends."),
  };
};

const ALL_GAMES: { href: string; title: string; titleEn?: string; de: string; en: string; tagDe: string; tagEn: string; bg: string; edge: string; art: ReactNode }[] = [
  {
    href: "/schach",
    title: "Schach",
    titleEn: "Chess",
    de: "Gegen Bots in fünf Stufen vom Anfänger bis zum Meister oder live gegen einen Freund, mit Uhr, Remis und Revanche.",
    en: "Against bots in five levels from beginner to master, or live against a friend, with clock, draws and rematch.",
    tagDe: "Brettspiel", tagEn: "Board game",
    bg: "linear-gradient(135deg, #3f86dd 0%, #1d3f7a 55%, #2c2a35 100%)", edge: "#14213d",
    art: (
      <svg viewBox="0 0 160 100" className="h-full w-full" aria-hidden>
        <g transform="translate(30 30) skewX(-18)">
          {Array.from({ length: 16 }, (_, i) => (
            <rect key={i} x={(i % 4) * 22} y={Math.floor(i / 4) * 15} width="22" height="15" fill={(i + Math.floor(i / 4)) % 2 ? "#7ca3d8" : "#eef3fb"} />
          ))}
          <rect x="0" y="0" width="88" height="60" fill="none" stroke="#0a1230" strokeWidth="3" />
        </g>
        <g transform="translate(44 6) scale(1.35)" fill="#fffdf8" stroke="#0a1230" strokeWidth="1.8" strokeLinejoin="round">
          <path d="M14.5 34c-.4-4 1.4-6.6 3.4-9.2 1.3-1.7 2.2-3.2 2-4.9l-2.6 1.6c-1.4.9-2.4 1.6-4 1.6h-1.8c-1.6 0-2.6-1.5-2-3l2.4-5.4c1.2-3.3 3.6-6 6.6-7.4l1.5-3.4 1.6 2.6c3.2-.4 6.8.7 9.2 3.6 3.5 4.3 3.3 10.4 1 14.9-1.2 2.4-1.3 5.6-1 9z" />
          <rect x="11" y="33.5" width="23" height="5.5" rx="2.2" />
        </g>
        <g transform="translate(96 24) scale(1.2)" fill="#33303d" stroke="#eef3fb" strokeWidth="1.8" strokeLinejoin="round">
          <path d="M22.5 3.6v8.6M18.8 7.4h7.4" stroke="#fffdf8" strokeWidth="2.6" fill="none" strokeLinecap="round" />
          <path d="M12 33.5c-3.2-6.6-3-12.2 1.2-14.2 3.6-1.6 7.2.4 9.3 4 2.1-3.6 5.7-5.6 9.3-4 4.2 2 4.4 7.6 1.2 14.2z" />
          <path d="M22.5 23.3c-2-3.4-2.4-6.4 0-8.6 2.4 2.2 2 5.2 0 8.6z" />
          <rect x="10" y="33.5" width="25" height="5.5" rx="2.2" />
        </g>
      </svg>
    ),
  },
  {
    href: "/memes",
    title: "Meme-Schmiede",
    titleEn: "Meme Forge",
    de: "Das Party-Spiel: Jeder bekommt eine Meme-Vorlage und schreibt den lustigsten Text. Dann bewertet ihr euch gegenseitig. 3 bis 12 Spieler.",
    en: "The party game: everyone gets a meme template and writes the funniest caption. Then you rate each other. 3 to 12 players.",
    tagDe: "Party-Spiel", tagEn: "Party game",
    bg: "linear-gradient(135deg, #b07cf0 0%, #ff6fa1 55%, #ffb547 100%)", edge: "#5b2a7a",
    art: (
      <svg viewBox="0 0 160 100" className="h-full w-full" aria-hidden>
        <g transform="rotate(-6 60 55)">
          <rect x="22" y="14" width="76" height="76" rx="6" fill="#fffdf8" stroke="#2c2a35" strokeWidth="3" />
          <rect x="28" y="20" width="64" height="18" rx="3" fill="#ffe8a3" />
          <path d="M33 29h20M57 29h28" stroke="#2c2a35" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="60" cy="62" r="15" fill="#ffd9b8" stroke="#2c2a35" strokeWidth="3" />
          <circle cx="55" cy="59" r="2.2" fill="#2c2a35" /><circle cx="65" cy="59" r="2.2" fill="#2c2a35" />
          <path d="M53 66q7 7 14 0" fill="none" stroke="#2c2a35" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M30 84h60" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
          <path d="M30 84h60" stroke="#2c2a35" strokeWidth="1.6" strokeLinecap="round" />
        </g>
        <g transform="rotate(8 122 52)">
          <rect x="98" y="24" width="50" height="56" rx="6" fill="#fffdf8" stroke="#2c2a35" strokeWidth="3" />
          <text x="123" y="62" textAnchor="middle" fontSize="28">😂</text>
        </g>
        <text x="136" y="24" fontSize="18">🔥</text>
      </svg>
    ),
  },
  {
    href: "/cart-race",
    title: "Cart Race",
    de: "Kart-Rennen mit Driften, Mini-Turbo, Item-Boxen, Raketen und Bananen. Abkürzungen, Vulkan-Tunnel, 8 Fahrer, online mit Freunden.",
    en: "Kart racing with drifting, mini-turbos, item boxes, rockets and bananas. shortcuts, a volcano tunnel, 8 racers, online with friends.",
    tagDe: "Kart-Rennen", tagEn: "Kart racing",
    bg: "linear-gradient(135deg, #ff3d7f 0%, #ff8a00 45%, #ffd23f 100%)", edge: "#8a1f3f",
    art: (
      <svg viewBox="0 0 160 100" className="h-full w-full" aria-hidden>
        <path d="M0 78h160v22H0z" fill="#2b2f3a" /><path d="M0 86h20M34 86h20M68 86h20M102 86h20M136 86h20" stroke="#fff" strokeWidth="3" strokeDasharray="0" />
        <path d="M40 70l10-16h46l16 10h14c4 0 6 3 6 6v4H40z" fill="#1f6fff" stroke="#0a1230" strokeWidth="3" />
        <circle cx="74" cy="44" r="13" fill="#ffd23f" stroke="#0a1230" strokeWidth="3" /><path d="M66 42h18v6H66z" fill="#0a1230" />
        <circle cx="56" cy="76" r="10" fill="#16171a" stroke="#0a1230" strokeWidth="2" /><circle cx="112" cy="76" r="10" fill="#16171a" stroke="#0a1230" strokeWidth="2" />
        <path d="M38 66L8 60M36 72L14 74" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
        <rect x="124" y="20" width="22" height="22" rx="4" fill="#fff" opacity=".85" transform="rotate(15 135 31)" /><text x="135" y="37" textAnchor="middle" fontSize="16" fontWeight="900" fill="#ff3d7f" transform="rotate(15 135 31)">!</text>
      </svg>
    ),
  },
  {
    href: "/rocket-football",
    title: "Rocket Football",
    de: "Auto-Fußball mit Boost, Flips und Wandfahren. 1v1 bis 3v3 gegen Bots oder online mit Freunden.",
    en: "Car soccer with boost, flips and wall driving. 1v1 to 3v3 against bots or online with friends.",
    tagDe: "Auto-Fußball", tagEn: "Car soccer",
    bg: "linear-gradient(135deg, #1f6fff 0%, #12204a 60%, #ff6a10 130%)", edge: "#0a1230",
    art: (
      <svg viewBox="0 0 160 100" className="h-full w-full" aria-hidden>
        <circle cx="112" cy="40" r="26" fill="#e8edf5" stroke="#0a1230" strokeWidth="3" />
        <path d="M98 22l14 7 14-7M93 48l12-5 7 12M131 48l-12-5-7 12M112 29v14" fill="none" stroke="#2a2f3a" strokeWidth="3" />
        <path d="M30 86v-9l10-9h30l14 9h10c4 0 5 3 5 5v4z" fill="#1f6fff" stroke="#0a1230" strokeWidth="3" />
        <path d="M44 70h14v7H38zM62 70h10l9 7H62z" fill="#9ff3ff" />
        <path d="M30 78l-22-5 5 7-7 5 24 0" fill="#ffb020" />
        <circle cx="44" cy="87" r="7" fill="#16171a" /><circle cx="84" cy="87" r="7" fill="#16171a" />
      </svg>
    ),
  },
];

// Rocket Football is paused: its card is hidden until the flag is switched back on
const GAMES = ALL_GAMES.filter((g) => g.href !== "/rocket-football" || ROCKET_FOOTBALL_ENABLED);

export default function Page({ lang }: { lang: Lang }) {
  const t = tr(lang);
  return (
    <div className="mx-auto max-w-4xl px-4 pb-16 pt-8 sm:pt-12">
      <h1 className="text-3xl font-semibold sm:text-4xl">{t("Andere Spiele", "Other games")}</h1>
      <p className="mt-2 text-muted">{t("Spiele zum Länger-Spielen – gegen Bots oder online mit Freunden.", "Games for longer sessions – against bots or online with friends.")}</p>
      <div className={`mt-8 grid gap-5 ${GAMES.length > 1 ? "sm:grid-cols-2" : "max-w-md"}`}>
        {GAMES.map((g) => (
          <Link key={g.href} href={g.href} className="chunk group flex flex-col overflow-hidden text-white" style={{ background: g.bg, ["--edge" as string]: g.edge }}>
            <div className="relative h-44 px-6 pt-5 transition-transform group-hover:scale-[1.03]">{g.art}</div>
            <div className="flex flex-1 flex-col gap-2 bg-black/25 px-5 pb-5 pt-4">
              <span className="w-fit rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wide">{t(g.tagDe, g.tagEn)}</span>
              <span className="font-display text-3xl font-semibold leading-none">{lang === "en" && g.titleEn ? g.titleEn : g.title}</span>
              <span className="text-sm font-bold leading-snug text-white/85">{t(g.de, g.en)}</span>
              <span className="mt-auto w-fit rounded-md bg-white px-4 py-2 font-display text-lg font-semibold text-ink">{t("Spielen", "Play")} →</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

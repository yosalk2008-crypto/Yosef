/**
 * Meme templates for the meme party game: classic meme formats, drawn new in the Koshertrivia style
 * (no photos or film stills from other memes – those are copyrighted). Each template is an SVG scene of
 * W × H units with text slots in the same units. Fixed words in a picture come in German and English.
 */
import type { ReactNode } from "react";
import { Box, Bubble, C, Face, Frame, INK, Label, PAPER, Person, SKIN } from "./art";

export type SlotStyle = "meme" | "ink" | "inkL" | "white";
export type Slot = { x: number; y: number; w: number; h: number; style: SlotStyle; ph: [string, string] };
export type Template = {
  key: string;
  name: [string, string];
  w: number;
  h: number;
  slots: Slot[];
  art: (t: (de: string, en: string) => string) => ReactNode;
};

const W = 600;

export const TEMPLATES: Template[] = [
  {
    key: "knoepfe",
    name: ["Zwei Knöpfe", "Two buttons"],
    w: W,
    h: 620,
    slots: [
      { x: 70, y: 60, w: 200, h: 100, style: "ink", ph: ["Knopf 1", "Button 1"] },
      { x: 330, y: 60, w: 200, h: 100, style: "ink", ph: ["Knopf 2", "Button 2"] },
      { x: 30, y: 540, w: 540, h: 70, style: "meme", ph: ["Wer muss sich entscheiden?", "Who has to choose?"] },
    ],
    art: () => (
      <Frame w={W} h={620} fill={C.sky}>
        <rect x={0} y={300} width={W} height={320} fill={C.yellow} />
        <line x1={0} y1={300} x2={W} y2={300} stroke={INK} strokeWidth={5} />
        <Box x={40} y={40} w={520} h={240} fill="#fff" r={20} />
        {[170, 430].map((cx) => (
          <g key={cx}>
            <ellipse cx={cx} cy={232} rx={70} ry={22} fill="#8a8580" stroke={INK} strokeWidth={5} />
            <path d={`M${cx - 58} 226 v-20 a58 18 0 0 1 116 0 v20`} fill={C.red} stroke={INK} strokeWidth={5} />
            <ellipse cx={cx} cy={206} rx={58} ry={18} fill="#ff7a6e" stroke={INK} strokeWidth={5} />
          </g>
        ))}
        <Person x={300} y={400} s={1} mood="sweat" pose="think" shirt={C.orange} />
        <path d="M352 352 q8 -14 0 -22" stroke="#7fc4ff" strokeWidth={6} fill="none" strokeLinecap="round" />
      </Frame>
    ),
  },
  {
    key: "nein-ja",
    name: ["Nein / Ja", "Nope / Yes"],
    w: W,
    h: 600,
    slots: [
      { x: 300, y: 20, w: 280, h: 260, style: "ink", ph: ["Das finde ich doof", "Not this"] },
      { x: 300, y: 320, w: 280, h: 260, style: "ink", ph: ["Das finde ich super", "This!"] },
    ],
    art: () => (
      <Frame w={W} h={600} fill="#fff">
        <rect x={0} y={0} width={290} height={300} fill={C.orange} />
        <rect x={0} y={300} width={290} height={300} fill={C.green} />
        <line x1={0} y1={300} x2={W} y2={300} stroke={INK} strokeWidth={5} />
        <line x1={290} y1={0} x2={290} y2={600} stroke={INK} strokeWidth={5} />
        <Person x={130} y={90} s={0.95} mood="angry" pose="hand-up" shirt={C.yellow} skin={SKIN[2]} />
        <path d="M222 40 l30 30 m0 -30 l-30 30" stroke={C.red} strokeWidth={10} strokeLinecap="round" />
        <Person x={130} y={390} s={0.95} mood="smug" pose="point-r" shirt={C.yellow} skin={SKIN[2]} />
        <path d="M230 352 l12 14 l24 -30" stroke="#2f8f3a" strokeWidth={10} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </Frame>
    ),
  },
  {
    key: "gehirn",
    name: ["Gehirn-Stufen", "Brain levels"],
    w: W,
    h: 640,
    slots: [0, 1, 2, 3].map((i) => ({ x: 14, y: 12 + i * 160, w: 330, h: 136, style: "ink" as SlotStyle, ph: [["Normal", "Schlau", "Genie", "Erleuchtet"][i], ["Normal", "Smart", "Genius", "Galaxy brain"][i]] as [string, string] })),
    art: () => (
      <Frame w={W} h={640} fill="#fff">
        {[0, 1, 2, 3].map((i) => {
          const y = i * 160;
          const glow = ["#e9e4de", "#ffe9a8", "#ffd36b", "#9fd8ff"][i];
          const brain = 16 + i * 9;
          return (
            <g key={i}>
              <rect x={358} y={y} width={242} height={160} fill={i === 3 ? "#2a2550" : PAPER} />
              {i > 0 && <circle cx={479} cy={y + 80} r={40 + i * 16} fill={glow} opacity={0.75} />}
              {i === 3 && [0, 1, 2, 3, 4, 5].map((k) => <circle key={k} cx={380 + k * 40} cy={y + 20 + ((k * 37) % 120)} r={2.5} fill="#fff" />)}
              <Face x={479} y={y + 90} r={34} mood={["meh", "happy", "grin", "love"][i] as "meh"} skin={i === 3 ? "#a8d8ff" : SKIN[3]} hairStyle={3} />
              <ellipse cx={479} cy={y + 52} rx={brain} ry={brain * 0.62} fill="#f6a5c0" stroke={INK} strokeWidth={4} />
              <path d={`M${479 - brain * 0.5} ${y + 52} q${brain * 0.25} -8 ${brain * 0.5} 0 t${brain * 0.5} 0`} stroke={INK} strokeWidth={3} fill="none" />
              <line x1={0} y1={y + 160} x2={W} y2={y + 160} stroke={INK} strokeWidth={5} />
            </g>
          );
        })}
        <line x1={358} y1={0} x2={358} y2={640} stroke={INK} strokeWidth={5} />
      </Frame>
    ),
  },
  {
    key: "erwartung",
    name: ["Erwartung / Realität", "Expectation / Reality"],
    w: W,
    h: 520,
    slots: [
      { x: 20, y: 14, w: 560, h: 80, style: "ink", ph: ["Worum geht’s?", "What is it?"] },
      { x: 20, y: 440, w: 270, h: 66, style: "ink", ph: ["So stellt man es sich vor", "What you imagine"] },
      { x: 310, y: 440, w: 270, h: 66, style: "ink", ph: ["So ist es wirklich", "What you get"] },
    ],
    art: (t) => (
      <Frame w={W} h={520} fill="#fff">
        <Box x={20} y={104} w={270} h={326} fill={C.sky} r={16} />
        <Box x={310} y={104} w={270} h={326} fill="#e7e1d8" r={16} />
        <Label x={155} y={140} text={t("ERWARTUNG", "EXPECTATION")} size={24} />
        <Label x={445} y={140} text={t("REALITÄT", "REALITY")} size={24} />
        {/* perfect cake */}
        <rect x={85} y={250} width={140} height={110} rx={10} fill={C.pink} stroke={INK} strokeWidth={5} />
        <path d="M85 280 q17 18 35 0 t35 0 t35 0 t35 0" fill="none" stroke="#fff" strokeWidth={8} />
        <rect x={150} y={208} width={10} height={42} fill={C.yellow} stroke={INK} strokeWidth={4} />
        <path d="M155 182 q12 14 0 26 q-12 -12 0 -26z" fill={C.orange} stroke={INK} strokeWidth={3} />
        {[110, 200].map((x) => <path key={x} d={`M${x} 170 l4 10 l10 2 l-8 7 l2 10 l-8 -5 l-8 5 l2 -10 l-8 -7 l10 -2z`} fill={C.yellow} stroke={INK} strokeWidth={2} />)}
        {/* collapsed cake */}
        <path d="M360 370 q20 -70 60 -40 q30 -50 70 -10 q30 10 30 50 z" fill={C.pink} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
        <path d="M430 320 l14 -30" stroke={INK} strokeWidth={5} />
        <path d="M448 284 q6 4 2 10" stroke={INK} strokeWidth={3} fill="none" />
        <path d="M372 372 q30 20 60 6 q40 18 88 -6" fill="none" stroke="#b77a5a" strokeWidth={6} strokeLinecap="round" />
      </Frame>
    ),
  },
  {
    key: "ausfahrt",
    name: ["Ausfahrt", "Last-second exit"],
    w: W,
    h: 600,
    slots: [
      { x: 120, y: 40, w: 170, h: 110, style: "white", ph: ["Geradeaus", "Straight on"] },
      { x: 320, y: 40, w: 170, h: 110, style: "white", ph: ["Ausfahrt", "Exit"] },
      { x: 150, y: 480, w: 300, h: 80, style: "meme", ph: ["Ich", "Me"] },
    ],
    art: () => (
      <Frame w={W} h={600} fill={C.sky}>
        <path d="M0 330 h600 v270 h-600z" fill={C.green} />
        <path d="M170 600 l110 -270 h40 l40 90 l220 180z" fill="#7d7a78" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
        <path d="M300 340 v40 m0 30 v40 m0 30 v50" stroke="#fff" strokeWidth={8} />
        <rect x={290} y={160} width={16} height={180} fill="#9aa1a6" stroke={INK} strokeWidth={4} />
        <Box x={110} y={30} w={190} h={130} fill="#2e8b57" r={10} />
        <Box x={310} y={30} w={190} h={130} fill="#2e8b57" r={10} />
        <path d="M205 148 v-14 m-10 6 l10 -12 l10 12" stroke="#fff" strokeWidth={5} fill="none" />
        <path d="M400 148 l16 -16 m-14 0 h14 v14" stroke="#fff" strokeWidth={5} fill="none" />
        {/* car swerving right */}
        <g transform="translate(400 470) rotate(-28)">
          <rect x={-70} y={-30} width={140} height={60} rx={18} fill={C.red} stroke={INK} strokeWidth={5} />
          <rect x={-40} y={-55} width={80} height={36} rx={10} fill={C.sky} stroke={INK} strokeWidth={5} />
          <circle cx={-40} cy={32} r={16} fill={INK} />
          <circle cx={40} cy={32} r={16} fill={INK} />
        </g>
        <path d="M300 560 q60 -10 90 -60" stroke={INK} strokeWidth={4} strokeDasharray="10 10" fill="none" />
      </Frame>
    ),
  },
  {
    key: "waage",
    name: ["Waage", "Scales"],
    w: W,
    h: 560,
    slots: [
      { x: 30, y: 300, w: 220, h: 100, style: "ink", ph: ["Wiegt viel", "Heavy stuff"] },
      { x: 350, y: 150, w: 220, h: 100, style: "ink", ph: ["Wiegt nichts", "Weighs nothing"] },
      { x: 30, y: 470, w: 540, h: 76, style: "meme", ph: ["Was ist wichtiger?", "What matters more?"] },
    ],
    art: () => (
      <Frame w={W} h={560} fill={C.purple}>
        <rect x={285} y={110} width={30} height={330} fill="#c9a46a" stroke={INK} strokeWidth={5} />
        <rect x={210} y={430} width={180} height={30} rx={10} fill="#c9a46a" stroke={INK} strokeWidth={5} />
        <line x1={120} y1={210} x2={480} y2={110} stroke={INK} strokeWidth={10} strokeLinecap="round" />
        <circle cx={300} cy={160} r={18} fill={C.yellow} stroke={INK} strokeWidth={5} />
        <path d="M120 210 l-90 90 h180z M480 110 l-90 90 h180z" fill="none" stroke={INK} strokeWidth={4} />
        <path d="M20 300 h200 q-10 40 -100 40 q-90 0 -100 -40z" fill={C.yellow} stroke={INK} strokeWidth={5} />
        <path d="M380 200 h200 q-10 40 -100 40 q-90 0 -100 -40z" fill={C.yellow} stroke={INK} strokeWidth={5} />
      </Frame>
    ),
  },
  {
    key: "niemand",
    name: ["Niemand: / Ich:", "Nobody: / Me:"],
    w: W,
    h: 600,
    slots: [
      { x: 30, y: 74, w: 540, h: 70, style: "inkL", ph: ["Ich: …", "Me: …"] },
      { x: 30, y: 520, w: 540, h: 70, style: "meme", ph: ["(was ich mache)", "(what I do)"] },
    ],
    art: (t) => (
      <Frame w={W} h={600} fill="#fff">
        <Label x={30} y={52} text={t("Niemand:", "Nobody:")} size={34} anchor="start" />
        <rect x={0} y={160} width={W} height={440} fill={C.teal} />
        <line x1={0} y1={160} x2={W} y2={160} stroke={INK} strokeWidth={5} />
        <Person x={300} y={260} s={1.1} mood="grin" pose="arms-up" shirt={C.pink} skin={SKIN[1]} hairStyle={1} hair="#5b3a2a" />
        {[120, 480, 150, 450].map((x, i) => <path key={i} d={`M${x} ${220 + i * 50} l10 -10 m-6 22 l14 -4`} stroke={INK} strokeWidth={4} strokeLinecap="round" />)}
      </Frame>
    ),
  },
  {
    key: "handy",
    name: ["Nachricht", "Text message"],
    w: W,
    h: 640,
    slots: [
      { x: 110, y: 150, w: 300, h: 120, style: "ink", ph: ["Nachricht", "Message"] },
      { x: 200, y: 330, w: 290, h: 120, style: "white", ph: ["Antwort", "Reply"] },
      { x: 30, y: 560, w: 540, h: 70, style: "meme", ph: ["Wer schreibt wem?", "Who texts whom?"] },
    ],
    art: (t) => (
      <Frame w={W} h={640} fill={C.blue}>
        <rect x={80} y={20} width={440} height={520} rx={46} fill={INK} />
        <rect x={98} y={70} width={404} height={430} rx={14} fill="#f2f2f7" />
        <rect x={240} y={34} width={120} height={22} rx={11} fill="#111" />
        <Face x={140} y={100} r={18} mood="happy" skin={SKIN[0]} />
        <Label x={168} y={108} text={t("Mama", "Mum")} size={22} anchor="start" />
        <Bubble x={100} y={140} w={320} h={140} tail="bl" fill="#e4e4ea" />
        <Bubble x={190} y={320} w={310} h={140} tail="br" fill="#3b82f6" />
        <Label x={498} y={490} text={t("Gelesen 23:59", "Read 23:59")} size={16} anchor="end" fill="#888" weight={600} />
      </Frame>
    ),
  },
  {
    key: "schlagzeile",
    name: ["Eilmeldung", "Breaking news"],
    w: W,
    h: 560,
    slots: [
      { x: 40, y: 120, w: 520, h: 130, style: "ink", ph: ["SCHLAGZEILE", "HEADLINE"] },
      { x: 300, y: 300, w: 260, h: 200, style: "inkL", ph: ["Was ist passiert?", "What happened?"] },
    ],
    art: (t) => (
      <Frame w={W} h={560} fill="#d9d2c5">
        <rect x={20} y={20} width={560} height={520} fill="#fbf8f1" stroke={INK} strokeWidth={5} />
        <Label x={300} y={78} text={t("DIE KOSHER-ZEITUNG", "THE KOSHER TIMES")} size={38} weight={800} />
        <line x1={40} y1={96} x2={560} y2={96} stroke={INK} strokeWidth={4} />
        <rect x={40} y={102} width={160} height={24} fill={C.red} />
        <Label x={120} y={120} text={t("EILMELDUNG", "BREAKING")} size={18} fill="#fff" weight={800} />
        <rect x={40} y={290} width={240} height={220} fill={C.sky} stroke={INK} strokeWidth={4} />
        <Person x={160} y={360} s={0.7} mood="shock" pose="arms-up" shirt={C.green} skin={SKIN[3]} />
      </Frame>
    ),
  },
  {
    key: "podium",
    name: ["Siegerpodest", "Podium"],
    w: W,
    h: 560,
    slots: [
      { x: 210, y: 300, w: 180, h: 100, style: "white", ph: ["Platz 1", "1st"] },
      { x: 20, y: 380, w: 180, h: 90, style: "white", ph: ["Platz 2", "2nd"] },
      { x: 400, y: 420, w: 180, h: 80, style: "white", ph: ["Platz 3", "3rd"] },
      { x: 30, y: 20, w: 540, h: 70, style: "meme", ph: ["Die besten …", "Best …"] },
    ],
    art: () => (
      <Frame w={W} h={560} fill={C.sky}>
        <rect x={210} y={290} width={180} height={270} fill={C.yellow} stroke={INK} strokeWidth={5} />
        <rect x={20} y={370} width={190} height={190} fill={C.grey} stroke={INK} strokeWidth={5} />
        <rect x={390} y={410} width={190} height={150} fill={C.orange} stroke={INK} strokeWidth={5} />
        <Label x={300} y={540} text="1" size={46} weight={800} />
        <Label x={115} y={540} text="2" size={40} weight={800} />
        <Label x={485} y={540} text="3" size={36} weight={800} />
        <path d="M262 150 h76 l-8 60 h-60z" fill={C.yellow} stroke={INK} strokeWidth={5} />
        <path d="M262 160 q-30 0 -24 24 q6 18 28 16 M338 160 q30 0 24 24 q-6 18 -28 16" fill="none" stroke={INK} strokeWidth={5} />
        <rect x={286} y={210} width={28} height={30} fill={C.yellow} stroke={INK} strokeWidth={5} />
        <rect x={266} y={240} width={68} height={18} rx={4} fill={C.yellow} stroke={INK} strokeWidth={5} />
        {[90, 140, 470, 520, 300].map((x, i) => <path key={i} d={`M${x} ${100 + (i % 2) * 60} l6 14 l15 2 l-11 10 l3 15 l-13 -7 l-13 7 l3 -15 l-11 -10 l15 -2z`} fill="#fff" stroke={INK} strokeWidth={2.5} />)}
      </Frame>
    ),
  },
  {
    key: "venn",
    name: ["Venn-Diagramm", "Venn diagram"],
    w: W,
    h: 520,
    slots: [
      { x: 50, y: 180, w: 160, h: 160, style: "ink", ph: ["Das eine", "One thing"] },
      { x: 390, y: 180, w: 160, h: 160, style: "ink", ph: ["Das andere", "Other thing"] },
      { x: 236, y: 200, w: 128, h: 120, style: "ink", ph: ["Beides", "Both"] },
      { x: 30, y: 20, w: 540, h: 70, style: "ink", ph: ["Titel", "Title"] },
    ],
    art: () => (
      <Frame w={W} h={520} fill="#fff">
        <circle cx={215} cy={270} r={180} fill={C.pink} fillOpacity={0.75} stroke={INK} strokeWidth={5} />
        <circle cx={385} cy={270} r={180} fill={C.blue} fillOpacity={0.65} stroke={INK} strokeWidth={5} />
      </Frame>
    ),
  },
  {
    key: "kurve",
    name: ["Laune-Kurve", "Mood chart"],
    w: W,
    h: 520,
    slots: [
      { x: 30, y: 14, w: 540, h: 66, style: "ink", ph: ["Meine Laune am …", "My mood on …"] },
      { x: 200, y: 92, w: 200, h: 70, style: "ink", ph: ["Hoch", "High"] },
      { x: 380, y: 330, w: 200, h: 70, style: "ink", ph: ["Tief", "Low"] },
      { x: 60, y: 450, w: 500, h: 56, style: "ink", ph: ["Zeit →", "Time →"] },
    ],
    art: () => (
      <Frame w={W} h={520} fill="#fff">
        <path d="M60 90 v350 h510" stroke={INK} strokeWidth={6} fill="none" strokeLinecap="round" />
        <path d="M60 90 l-10 16 m10 -16 l10 16 M570 440 l-16 -10 m16 10 l-16 10" stroke={INK} strokeWidth={5} />
        <path d="M70 380 C150 360 200 140 300 170 S420 430 470 410 S540 300 560 320" stroke={C.red} strokeWidth={8} fill="none" strokeLinecap="round" />
        <circle cx={300} cy={170} r={11} fill={C.yellow} stroke={INK} strokeWidth={4} />
        <circle cx={470} cy={410} r={11} fill={C.blue} stroke={INK} strokeWidth={4} />
      </Frame>
    ),
  },
  {
    key: "ich-und-ich",
    name: ["Ich und ich", "Spot the difference"],
    w: W,
    h: 560,
    slots: [
      { x: 20, y: 20, w: 260, h: 90, style: "ink", ph: ["Du", "You"] },
      { x: 320, y: 20, w: 260, h: 90, style: "ink", ph: ["Ich", "Me"] },
      { x: 30, y: 470, w: 540, h: 76, style: "meme", ph: ["Wir sind gleich", "We are the same"] },
    ],
    art: () => (
      <Frame w={W} h={560} fill={C.green}>
        <Person x={160} y={210} s={1} mood="shock" pose="point-r" shirt={C.red} skin={SKIN[1]} />
        <Person x={440} y={210} s={1} mood="shock" pose="point-l" shirt={C.red} skin={SKIN[1]} />
      </Frame>
    ),
  },
  {
    key: "tafel",
    name: ["Tafel", "Blackboard"],
    w: W,
    h: 560,
    slots: [
      { x: 60, y: 50, w: 480, h: 220, style: "white", ph: ["An der Tafel steht …", "On the board …"] },
      { x: 30, y: 480, w: 540, h: 70, style: "meme", ph: ["Die Klasse:", "The class:"] },
    ],
    art: () => (
      <Frame w={W} h={560} fill="#e9dfcf">
        <rect x={40} y={30} width={520} height={260} rx={8} fill="#2f5d4a" stroke="#8a5a32" strokeWidth={14} />
        <rect x={360} y={288} width={120} height={10} fill="#8a5a32" />
        <rect x={380} y={280} width={30} height={10} fill="#fff" stroke={INK} strokeWidth={2} />
        <Person x={110} y={340} s={0.8} mood="smug" pose="point-r" shirt="#6b5b95" skin={SKIN[3]} hairStyle={3} />
        <rect x={0} y={470} width={W} height={90} fill="#c9a46a" />
      </Frame>
    ),
  },
  {
    key: "eisberg",
    name: ["Eisberg", "Iceberg"],
    w: W,
    h: 620,
    slots: [
      { x: 20, y: 20, w: 200, h: 140, style: "ink", ph: ["Was alle sehen", "What everyone sees"] },
      { x: 150, y: 280, w: 300, h: 100, style: "white", ph: ["Was wenige wissen", "What few know"] },
      { x: 150, y: 450, w: 300, h: 110, style: "white", ph: ["Ganz tief unten", "Deep down"] },
    ],
    art: () => (
      <Frame w={W} h={620} fill={C.sky}>
        <rect x={0} y={180} width={W} height={440} fill="#2b6cb0" />
        <rect x={0} y={400} width={W} height={220} fill="#1d4e89" />
        <path d="M230 180 l40 -140 l40 30 l50 110z" fill="#fff" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
        <path d="M230 180 h130 l120 130 l-60 210 l-240 60 l-90 -220z" fill="#bfe3f7" fillOpacity={0.55} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
        <line x1={0} y1={180} x2={W} y2={180} stroke={INK} strokeWidth={5} />
        <path d="M30 170 q15 -10 30 0 t30 0 M480 172 q15 -10 30 0 t30 0" stroke="#fff" strokeWidth={4} fill="none" />
      </Frame>
    ),
  },
  {
    key: "zeichnung",
    name: ["Anfang gut, Ende …", "Started well …"],
    w: W,
    h: 520,
    slots: [
      { x: 20, y: 420, w: 270, h: 86, style: "ink", ph: ["Am Anfang", "At the start"] },
      { x: 310, y: 420, w: 270, h: 86, style: "ink", ph: ["Am Ende", "At the end"] },
    ],
    art: () => (
      <Frame w={W} h={520} fill="#fff">
        <rect x={20} y={20} width={560} height={390} rx={14} fill="#fffaf0" stroke={INK} strokeWidth={5} />
        <line x1={300} y1={30} x2={300} y2={400} stroke={INK} strokeWidth={3} strokeDasharray="12 10" />
        {/* detailed half of a sun with rays */}
        <circle cx={300} cy={210} r={110} fill={C.yellow} stroke={INK} strokeWidth={5} />
        <rect x={300} y={95} width={120} height={240} fill="#fffaf0" />
        {Array.from({ length: 9 }, (_, i) => {
          const a = Math.PI / 2 + (i * Math.PI) / 8;
          return <line key={i} x1={300 + Math.cos(a) * 125} y1={210 + Math.sin(a) * 125} x2={300 + Math.cos(a) * 170} y2={210 + Math.sin(a) * 170} stroke={C.orange} strokeWidth={9} strokeLinecap="round" />;
        })}
        <circle cx={262} cy={185} r={9} fill={INK} />
        <path d="M240 240 q30 25 60 22" stroke={INK} strokeWidth={5} fill="none" strokeLinecap="round" />
        <circle cx={240} cy={215} r={10} fill="#f28b8b" opacity={0.6} />
        {/* scribbled half */}
        <path d="M300 100 q120 10 100 110 q-10 90 -100 110" stroke={INK} strokeWidth={4} fill="none" />
        <path d="M320 150 l6 6 M350 200 q10 10 -10 20 M410 120 l30 -20 M420 230 l40 10 M400 310 l30 30" stroke={INK} strokeWidth={4} strokeLinecap="round" />
        <circle cx={340} cy={180} r={4} fill={INK} />
      </Frame>
    ),
  },
  {
    key: "drei-uhr",
    name: ["3 Uhr nachts", "3 a.m."],
    w: W,
    h: 560,
    slots: [
      { x: 250, y: 30, w: 320, h: 150, style: "ink", ph: ["Mein Gehirn um 3 Uhr:", "My brain at 3 a.m.:"] },
      { x: 30, y: 480, w: 540, h: 70, style: "white", ph: ["Ich", "Me"] },
    ],
    art: () => (
      <Frame w={W} h={560} fill="#232046">
        {[60, 140, 520, 90, 560].map((x, i) => <circle key={i} cx={x} cy={40 + i * 37} r={2.5} fill="#fff" />)}
        <circle cx={120} cy={100} r={50} fill="#fff6c8" stroke={INK} strokeWidth={4} />
        <circle cx={140} cy={88} r={50} fill="#232046" />
        <Bubble x={240} y={20} w={340} h={170} tail="bl" fill="#fff" />
        <rect x={40} y={330} width={520} height={140} rx={20} fill="#6b6bb5" stroke={INK} strokeWidth={5} />
        <rect x={60} y={290} width={150} height={70} rx={24} fill="#fff" stroke={INK} strokeWidth={5} />
        <Face x={135} y={300} r={44} mood="awake" skin={SKIN[0]} />
        <path d="M180 360 q160 -30 380 0" fill="#8f8fd6" stroke={INK} strokeWidth={5} />
        <rect x={470} y={250} width={90} height={60} rx={10} fill={INK} />
        <text x={515} y={292} fontSize={30} fill="#ff5a5a" textAnchor="middle" fontFamily="monospace" fontWeight={700}>
          3:07
        </text>
      </Frame>
    ),
  },
  {
    key: "schild",
    name: ["Schild hochhalten", "Holding a sign"],
    w: W,
    h: 600,
    slots: [
      { x: 140, y: 70, w: 320, h: 180, style: "ink", ph: ["Auf dem Schild steht …", "The sign says …"] },
      { x: 30, y: 520, w: 540, h: 70, style: "meme", ph: ["Ich bei …", "Me at …"] },
    ],
    art: () => (
      <Frame w={W} h={600} fill={C.yellow}>
        <rect x={290} y={250} width={20} height={150} fill="#c9a46a" stroke={INK} strokeWidth={4} />
        <rect x={120} y={50} width={360} height={220} rx={10} fill="#fff" stroke={INK} strokeWidth={6} />
        <Person x={300} y={330} s={0.95} mood="angry" pose="hold" shirt={C.purple} skin={SKIN[4]} hairStyle={2} hair="#2a1d15" />
      </Frame>
    ),
  },
  {
    key: "tueren",
    name: ["Zwei Türen", "Two doors"],
    w: W,
    h: 600,
    slots: [
      { x: 60, y: 40, w: 200, h: 80, style: "ink", ph: ["Tür 1", "Door 1"] },
      { x: 340, y: 40, w: 200, h: 80, style: "ink", ph: ["Tür 2", "Door 2"] },
      { x: 30, y: 520, w: 540, h: 70, style: "meme", ph: ["Ich: nimmt Tür …", "Me: picks …"] },
    ],
    art: () => (
      <Frame w={W} h={600} fill="#efe6da">
        <rect x={0} y={420} width={W} height={180} fill="#c9a46a" />
        <line x1={0} y1={420} x2={W} y2={420} stroke={INK} strokeWidth={5} />
        <rect x={70} y={130} width={180} height={290} rx={8} fill={C.blue} stroke={INK} strokeWidth={5} />
        <rect x={350} y={130} width={180} height={290} rx={8} fill={C.red} stroke={INK} strokeWidth={5} />
        <circle cx={226} cy={290} r={9} fill={C.yellow} stroke={INK} strokeWidth={3} />
        <circle cx={374} cy={290} r={9} fill={C.yellow} stroke={INK} strokeWidth={3} />
        <Person x={300} y={330} s={0.75} mood="think" pose="think" shirt={C.green} skin={SKIN[2]} />
      </Frame>
    ),
  },
  {
    key: "pyramide",
    name: ["Pyramide", "Pyramid"],
    w: W,
    h: 560,
    slots: [
      { x: 230, y: 120, w: 140, h: 90, style: "ink", ph: ["Spitze", "Top"] },
      { x: 175, y: 250, w: 250, h: 90, style: "ink", ph: ["Mitte", "Middle"] },
      { x: 110, y: 380, w: 380, h: 100, style: "ink", ph: ["Basis", "Base"] },
    ],
    art: () => (
      <Frame w={W} h={560} fill={C.sky}>
        <path d="M300 40 L560 500 H40 Z" fill={C.yellow} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
        <line x1={190} y1={234} x2={410} y2={234} stroke={INK} strokeWidth={5} />
        <line x1={118} y1={364} x2={482} y2={364} stroke={INK} strokeWidth={5} />
        <path d="M300 40 L410 234 H190 Z" fill={C.orange} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
      </Frame>
    ),
  },
  {
    key: "versus",
    name: ["Gegeneinander", "Versus"],
    w: W,
    h: 520,
    slots: [
      { x: 20, y: 400, w: 250, h: 100, style: "meme", ph: ["Kämpfer 1", "Fighter 1"] },
      { x: 330, y: 400, w: 250, h: 100, style: "meme", ph: ["Kämpfer 2", "Fighter 2"] },
    ],
    art: () => (
      <Frame w={W} h={520} fill="#3a2a6b">
        <path d="M0 0 h330 l-60 520 h-270z" fill="#3b82f6" />
        <path d="M330 0 h270 v520 h-330z" fill="#e05a4f" />
        <path d="M330 0 l-60 520" stroke={INK} strokeWidth={8} />
        <Person x={140} y={170} s={1} mood="angry" pose="arms-up" shirt={C.yellow} skin={SKIN[0]} />
        <Person x={460} y={170} s={1} mood="angry" pose="arms-up" shirt={C.green} skin={SKIN[2]} hairStyle={1} hair="#6b3d1f" />
        <circle cx={300} cy={250} r={52} fill={C.yellow} stroke={INK} strokeWidth={6} />
        <Label x={300} y={266} text="VS" size={46} weight={800} />
      </Frame>
    ),
  },
  {
    key: "streit",
    name: ["Streit", "Argument"],
    w: W,
    h: 560,
    slots: [
      { x: 30, y: 30, w: 260, h: 140, style: "ink", ph: ["Er sagt …", "One says …"] },
      { x: 310, y: 30, w: 260, h: 140, style: "ink", ph: ["Sie sagt …", "Other says …"] },
      { x: 30, y: 480, w: 540, h: 70, style: "meme", ph: ["Worum es eigentlich geht", "What it’s really about"] },
    ],
    art: () => (
      <Frame w={W} h={560} fill={C.pink}>
        <Bubble x={20} y={20} w={280} h={160} tail="bl" />
        <Bubble x={300} y={20} w={280} h={160} tail="br" />
        <Person x={150} y={280} s={0.85} mood="angry" pose="point-r" shirt={C.blue} skin={SKIN[3]} />
        <Person x={450} y={280} s={0.85} mood="angry" pose="point-l" shirt={C.orange} skin={SKIN[1]} hairStyle={2} hair="#3b2416" />
      </Frame>
    ),
  },
  {
    key: "geschenk",
    name: ["Geschenk", "The gift"],
    w: W,
    h: 600,
    slots: [
      { x: 30, y: 20, w: 540, h: 80, style: "ink", ph: ["Was ich wollte", "What I wanted"] },
      { x: 150, y: 330, w: 300, h: 120, style: "white", ph: ["Was ich bekam", "What I got"] },
    ],
    art: () => (
      <Frame w={W} h={600} fill={C.teal}>
        <rect x={130} y={300} width={340} height={260} rx={10} fill={C.red} stroke={INK} strokeWidth={6} />
        <rect x={110} y={250} width={380} height={60} rx={10} fill="#ff7a6e" stroke={INK} strokeWidth={6} transform="rotate(-12 110 310)" />
        <rect x={282} y={300} width={36} height={260} fill={C.yellow} stroke={INK} strokeWidth={5} />
        <Face x={95} y={470} r={46} mood="sad" skin={SKIN[0]} />
        <Face x={510} y={470} r={46} mood="cry" skin={SKIN[2]} hairStyle={1} />
      </Frame>
    ),
  },
  {
    key: "lupe",
    name: ["Detektiv", "Detective"],
    w: W,
    h: 560,
    slots: [
      { x: 300, y: 30, w: 280, h: 150, style: "ink", ph: ["Hmm, verdächtig …", "Hmm, suspicious …"] },
      { x: 30, y: 480, w: 540, h: 70, style: "meme", ph: ["Ich, wenn …", "Me when …"] },
    ],
    art: () => (
      <Frame w={W} h={560} fill="#e9dfcf">
        <Bubble x={290} y={20} w={300} h={170} tail="bl" />
        <Person x={190} y={250} s={0.95} mood="think" pose="hold" shirt="#a0784b" skin={SKIN[0]} />
        <path d="M120 200 h140 l-14 -30 h-112z" fill="#7a5a3a" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
        <circle cx={300} cy={320} r={56} fill="#cfe8f7" fillOpacity={0.6} stroke={INK} strokeWidth={8} />
        <line x1={260} y1={360} x2={220} y2={410} stroke="#7a5a3a" strokeWidth={16} strokeLinecap="round" />
        <circle cx={300} cy={320} r={14} fill={INK} />
      </Frame>
    ),
  },
  {
    key: "wetter",
    name: ["Wetterbericht", "Weather report"],
    w: W,
    h: 560,
    slots: [
      { x: 30, y: 20, w: 540, h: 70, style: "white", ph: ["Die Aussichten für …", "Forecast for …"] },
      { x: 300, y: 330, w: 270, h: 120, style: "white", ph: ["Vorhersage", "Forecast"] },
    ],
    art: () => (
      <Frame w={W} h={560} fill="#1e3a5f">
        <rect x={280} y={110} width={300} height={360} rx={14} fill="#3a7bd5" stroke={INK} strokeWidth={5} />
        <circle cx={360} cy={190} r={34} fill={C.yellow} stroke={INK} strokeWidth={5} />
        <path d="M400 250 q-10 -40 30 -40 q10 -30 50 -10 q40 0 30 50z" fill="#fff" stroke={INK} strokeWidth={5} />
        <path d="M430 270 l-8 22 M460 270 l-8 22 M490 270 l-8 22" stroke="#9fd8ff" strokeWidth={6} strokeLinecap="round" />
        <Person x={140} y={260} s={0.95} mood="grin" pose="point-r" shirt={C.purple} skin={SKIN[1]} hairStyle={2} hair="#c9a46a" />
      </Frame>
    ),
  },
  {
    key: "denken",
    name: ["Gedankenblase", "Thought bubble"],
    w: W,
    h: 560,
    slots: [
      { x: 220, y: 40, w: 340, h: 170, style: "ink", ph: ["Was ich denke", "What I think"] },
      { x: 30, y: 480, w: 540, h: 70, style: "meme", ph: ["Was ich sage", "What I say"] },
    ],
    art: () => (
      <Frame w={W} h={560} fill={C.green}>
        <ellipse cx={390} cy={125} rx={190} ry={110} fill="#fff" stroke={INK} strokeWidth={5} />
        <circle cx={240} cy={255} r={18} fill="#fff" stroke={INK} strokeWidth={5} />
        <circle cx={210} cy={290} r={11} fill="#fff" stroke={INK} strokeWidth={5} />
        <Person x={150} y={330} s={0.85} mood="smug" pose="idle" shirt={C.yellow} skin={SKIN[3]} />
      </Frame>
    ),
  },
];

export const TEMPLATE_BY_KEY: Record<string, Template> = Object.fromEntries(TEMPLATES.map((t) => [t.key, t]));

/** Topics for "Themen" mode: every round one topic everybody writes about. */
export const TOPICS: [string, string][] = [
  ["Schule", "School"],
  ["Montagmorgen", "Monday morning"],
  ["Hausaufgaben", "Homework"],
  ["Ferien", "Holidays"],
  ["Fußball", "Football"],
  ["Essen", "Food"],
  ["Handy-Akku bei 1 %", "Phone at 1 %"],
  ["Der Klassenchat", "The class group chat"],
  ["Eltern", "Parents"],
  ["Sportunterricht", "PE class"],
  ["Mathe", "Maths"],
  ["Geburtstag", "Birthdays"],
  ["Zocken", "Gaming"],
  ["Das Wetter", "The weather"],
  ["Klassenfahrt", "School trip"],
  ["Prüfung morgen", "Exam tomorrow"],
  ["Die Mensa", "The cafeteria"],
  ["Haustiere", "Pets"],
  ["Wochenende", "Weekend"],
  ["Früh aufstehen", "Getting up early"],
  ["Kein WLAN", "No Wi-Fi"],
  ["Geschwister", "Siblings"],
  ["Urlaub", "Vacation"],
  ["Bus und Bahn", "The bus"],
  ["Lehrer", "Teachers"],
  ["Länderjagd verloren", "Lost at Country Hunt"],
  ["Winter", "Winter"],
  ["Der letzte Tag vor den Ferien", "Last day before the holidays"],
  ["Einkaufen", "Shopping"],
  ["Aufräumen", "Cleaning your room"],
];

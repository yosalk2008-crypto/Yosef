/** Eigene Schachfiguren als SVG (viewBox 45 × 45). p: 1 Bauer … 6 König, + 8 = schwarz. */

const INK = "#2c2a35";

function Shapes({ t, dark }: { t: number; dark: boolean }) {
  const line = dark ? "#e9e2d6" : INK;
  switch (t) {
    case 1:
      return (
        <>
          <circle cx="22.5" cy="13.5" r="6" />
          <rect x="16.5" y="20" width="12" height="3.4" rx="1.7" />
          <path d="M16.6 34c0-5.2 2.6-8.8 4-10.6h3.8c1.4 1.8 4 5.4 4 10.6z" />
          <rect x="11" y="33.5" width="23" height="5.5" rx="2.2" />
        </>
      );
    case 2:
      return (
        <>
          <path d="M14.5 34c-.4-4 1.4-6.6 3.4-9.2 1.3-1.7 2.2-3.2 2-4.9l-2.6 1.6c-1.4.9-2.4 1.6-4 1.6h-1.8c-1.6 0-2.6-1.5-2-3l2.4-5.4c1.2-3.3 3.6-6 6.6-7.4l1.5-3.4 1.6 2.6c3.2-.4 6.8.7 9.2 3.6 3.5 4.3 3.3 10.4 1 14.9-1.2 2.4-1.3 5.6-1 9z" />
          <rect x="11" y="33.5" width="23" height="5.5" rx="2.2" />
          <circle cx="18.2" cy="13.2" r="1.25" fill={line} stroke="none" />
          <path d="M12.6 20.6h1.6" stroke={line} strokeWidth="1.3" fill="none" />
          <path d="M25.5 9.5c3 1.5 5 4.6 5.1 8.6" stroke={line} strokeWidth="1.2" fill="none" opacity=".75" />
        </>
      );
    case 3:
      return (
        <>
          <circle cx="22.5" cy="5.6" r="2.2" />
          <path d="M22.5 7.4c-5.4 4.8-7.2 9-6.2 12.4.8 2.6 3 3.6 6.2 3.6s5.4-1 6.2-3.6c1-3.4-.8-7.6-6.2-12.4z" />
          <path d="M24.8 12.2l-3.6 4.6" stroke={line} strokeWidth="1.5" fill="none" />
          <rect x="16.8" y="22.6" width="11.4" height="3.4" rx="1.7" />
          <path d="M15.8 34c0-4.4 2.4-7 3.8-8h5.8c1.4 1 3.8 3.6 3.8 8z" />
          <rect x="11" y="33.5" width="23" height="5.5" rx="2.2" />
        </>
      );
    case 4:
      return (
        <>
          <path d="M12 17.5V9h4.2v3.2h4.2V9h4.2v3.2h4.2V9H33v8.5z" />
          <path d="M14.2 34l1.5-16.5h13.6L30.8 34z" />
          <path d="M15.6 21h13.8" stroke={line} strokeWidth="1.2" fill="none" />
          <rect x="10" y="33.5" width="25" height="5.5" rx="2" />
        </>
      );
    case 5:
      return (
        <>
          <path d="M12.6 33.5L9 14.5l5.8 9.6 1-12.8 4.6 11.8 2.1-13.4 2.1 13.4 4.6-11.8 1 12.8 5.8-9.6-3.6 19z" />
          {[[9, 13], [15.8, 9.8], [22.5, 8], [29.2, 9.8], [36, 13]].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="2.3" />
          ))}
          <path d="M13.4 29.6h18.2" stroke={line} strokeWidth="1.2" fill="none" />
          <rect x="10" y="33.5" width="25" height="5.5" rx="2.2" />
        </>
      );
    default:
      return (
        <>
          <path d="M22.5 3.6v8.6M18.8 7.4h7.4" stroke={INK} strokeWidth="2.4" fill="none" strokeLinecap="round" />
          <path d="M12 33.5c-3.2-6.6-3-12.2 1.2-14.2 3.6-1.6 7.2.4 9.3 4 2.1-3.6 5.7-5.6 9.3-4 4.2 2 4.4 7.6 1.2 14.2z" />
          <path d="M22.5 23.3c-2-3.4-2.4-6.4 0-8.6 2.4 2.2 2 5.2 0 8.6z" />
          <path d="M13.4 29.6h18.2" stroke={line} strokeWidth="1.2" fill="none" />
          <rect x="10" y="33.5" width="25" height="5.5" rx="2.2" />
        </>
      );
  }
}

export function Piece({ p, className = "" }: { p: number; className?: string }) {
  const dark = p > 8;
  return (
    <svg viewBox="0 0 45 45" className={className} aria-hidden>
      <g fill={dark ? "#33303d" : "#fffdf8"} stroke={INK} strokeWidth="1.6" strokeLinejoin="round">
        <Shapes t={p & 7} dark={dark} />
      </g>
    </svg>
  );
}

export const PIECE_NAME: Record<number, [string, string]> = {
  1: ["Bauer", "pawn"],
  2: ["Springer", "knight"],
  3: ["Läufer", "bishop"],
  4: ["Turm", "rook"],
  5: ["Dame", "queen"],
  6: ["König", "king"],
};

"use client";

/** Draws a meme: the template’s SVG scene with the texts laid over it, each shrunk until it fits its box. */
import { useLayoutEffect, useRef, type CSSProperties } from "react";
import { useT } from "@/lib/i18n";
import { TEMPLATE_BY_KEY, type SlotStyle, type Template } from "@/lib/memes/templates";

const STYLE: Record<SlotStyle, CSSProperties> = {
  meme: { color: "#fff", WebkitTextStroke: "0.09em #2c2a35", paintOrder: "stroke fill", textAlign: "center", textTransform: "uppercase", letterSpacing: "0.01em" },
  ink: { color: "#2c2a35", textAlign: "center" },
  inkL: { color: "#2c2a35", textAlign: "left", justifyContent: "flex-start" },
  white: { color: "#fff", textAlign: "center", textShadow: "0 2px 0 rgba(0,0,0,.35)" },
};

function FitText({ text, style, max }: { text: string; style: SlotStyle; max: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const box = el.parentElement!;
    let size = max;
    el.style.overflowWrap = "normal";
    el.style.fontSize = `${size}px`;
    while (size > 9 && (el.scrollHeight > box.clientHeight + 1 || el.scrollWidth > box.clientWidth + 1)) {
      size -= 1;
      el.style.fontSize = `${size}px`;
    }
    // a single very long word: allow breaking it as a last resort
    if (el.scrollWidth > box.clientWidth + 1) el.style.overflowWrap = "anywhere";
  });
  return (
    <div ref={ref} className="font-display font-bold leading-[1.08]" style={{ ...STYLE[style], width: "100%" }}>
      {text}
    </div>
  );
}

export function MemeView({
  tpl,
  lines,
  showHints = false,
  className = "",
  svgRef,
}: {
  tpl: string | Template;
  lines: string[];
  showHints?: boolean;
  className?: string;
  svgRef?: React.Ref<SVGSVGElement>;
}) {
  const t = useT();
  const T = typeof tpl === "string" ? TEMPLATE_BY_KEY[tpl] : tpl;
  if (!T) return null;
  return (
    <div className={`relative w-full overflow-hidden rounded-xl border-[3px] border-ink bg-white ${className}`} style={{ aspectRatio: `${T.w} / ${T.h}` }}>
      <svg ref={svgRef} viewBox={`0 0 ${T.w} ${T.h}`} className="absolute inset-0 h-full w-full" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        {T.art(t)}
      </svg>
      {T.slots.map((s, i) => {
        const txt = (lines[i] || "").trim();
        const hint = !txt && showHints;
        if (!txt && !hint) return null;
        return (
          <div
            key={i}
            className="absolute flex items-center justify-center"
            style={{ left: `${(s.x / T.w) * 100}%`, top: `${(s.y / T.h) * 100}%`, width: `${(s.w / T.w) * 100}%`, height: `${(s.h / T.h) * 100}%`, opacity: hint ? 0.45 : 1, containerType: "size" } as CSSProperties}
          >
            <FitText text={txt || t(s.ph[0], s.ph[1])} style={s.style} max={44} />
          </div>
        );
      })}
    </div>
  );
}

/** Paints a meme onto a canvas (for “save picture”): the SVG scene, then the texts with the same fitting. */
export async function memeToPng(svg: SVGSVGElement, T: Template, lines: string[], fontFamily: string): Promise<Blob | null> {
  const scale = 2;
  const canvas = document.createElement("canvas");
  canvas.width = T.w * scale;
  canvas.height = T.h * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const xml = new XMLSerializer().serializeToString(svg);
  const img = new Image();
  img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(xml);
  await new Promise((ok, no) => {
    img.onload = ok;
    img.onerror = no;
  });
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  ctx.scale(scale, scale);
  T.slots.forEach((s, i) => {
    let text = (lines[i] || "").trim();
    if (!text) return;
    if (s.style === "meme") text = text.toUpperCase();
    // shrink until the wrapped lines fit
    let size = 44;
    let rows: string[] = [];
    for (; size > 7; size--) {
      ctx.font = `700 ${size}px ${fontFamily}`;
      rows = wrap(ctx, text, s.w);
      if (rows.length * size * 1.08 <= s.h && rows.every((r) => ctx.measureText(r).width <= s.w + 1)) break;
    }
    const lh = size * 1.08;
    const top = s.y + (s.h - rows.length * lh) / 2 + size * 0.85;
    ctx.textAlign = s.style === "inkL" ? "left" : "center";
    const x = s.style === "inkL" ? s.x : s.x + s.w / 2;
    rows.forEach((r, k) => {
      const y = top + k * lh;
      if (s.style === "meme") {
        ctx.lineWidth = size * 0.18;
        ctx.strokeStyle = "#2c2a35";
        ctx.lineJoin = "round";
        ctx.strokeText(r, x, y);
        ctx.fillStyle = "#fff";
      } else if (s.style === "white") {
        ctx.fillStyle = "rgba(0,0,0,.35)";
        ctx.fillText(r, x, y + 2);
        ctx.fillStyle = "#fff";
      } else ctx.fillStyle = "#2c2a35";
      ctx.fillText(r, x, y);
    });
  });
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.font = `700 20px ${fontFamily}`;
  ctx.textAlign = "right";
  ctx.fillStyle = "rgba(44,42,53,.55)";
  ctx.fillText("koshertrivia.de", canvas.width - 14, canvas.height - 12);
  return new Promise((ok) => canvas.toBlob((b) => ok(b), "image/png"));
}

function wrap(ctx: CanvasRenderingContext2D, text: string, w: number) {
  const out: string[] = [];
  for (const para of text.split("\n")) {
    let line = "";
    for (const word of para.split(/\s+/)) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width <= w || !line) line = test;
      else {
        out.push(line);
        line = word;
      }
    }
    out.push(line);
  }
  return out;
}

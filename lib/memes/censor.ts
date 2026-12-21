import { isHatefulName } from "@/lib/data/hassnamen";

/** Masks hateful words (Nazi words, slurs, mass murderers) in a meme caption: single words and runs of up to 3 words. */
export function censor(text: string): string {
  const parts = text.split(/(\s+)/);
  const idx = parts.map((p, i) => (/\S/.test(p) ? i : -1)).filter((i) => i >= 0);
  const bad = new Set<number>();
  for (let a = 0; a < idx.length; a++)
    for (let n = 1; n <= 3 && a + n <= idx.length; n++) {
      const run = idx.slice(a, a + n);
      if (isHatefulName(run.map((i) => parts[i]).join(""))) {
        // narrow down to the single words if one of them is the problem
        const single = run.filter((i) => isHatefulName(parts[i]));
        (single.length ? single : run).forEach((i) => bad.add(i));
      }
    }
  return parts.map((p, i) => (bad.has(i) ? "*".repeat(Math.min(6, p.length)) : p)).join("");
}

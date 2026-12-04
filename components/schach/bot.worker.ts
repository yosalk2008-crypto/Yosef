import { botMove, Searcher } from "@/lib/schach/engine";

const searcher = new Searcher();
self.onmessage = (e: MessageEvent<{ id: number; moves: string[]; level: number }>) => {
  const { id, moves, level } = e.data;
  const r = botMove(moves, level, searcher);
  (self as unknown as Worker).postMessage({ id, ...r });
};

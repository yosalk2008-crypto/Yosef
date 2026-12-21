import type { Metadata } from "next";
import { Suspense } from "react";
import { MemeParty } from "@/components/memes/MemeParty";
import type { Lang } from "@/lib/i18n";
import { tr } from "@/lib/tr";

export const meta = (lang: Lang): Metadata => {
  const t = tr(lang);
  return {
    title: t("Meme-Schmiede – Meme-Partyspiel online mit Freunden", "Meme Forge – online meme party game with friends"),
    description: t(
      "Das Meme-Partyspiel im Browser: Jeder bekommt eine Meme-Vorlage, schreibt den lustigsten Text, dann bewertet ihr euch gegenseitig. 3 bis 12 Spieler, mit Code, kostenlos, ohne Anmeldung.",
      "The meme party game in your browser: everyone gets a meme template, writes the funniest caption, then you rate each other. 3 to 12 players, with a code, free, no sign-up."
    ),
  };
};

export default function Page() {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <MemeParty />
    </Suspense>
  );
}

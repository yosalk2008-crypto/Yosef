import type { Metadata } from "next";
import { Suspense } from "react";
import { Schach } from "@/components/schach/Schach";
import type { Lang } from "@/lib/i18n";
import { tr } from "@/lib/tr";

export const meta = (lang: Lang): Metadata => {
  const t = tr(lang);
  return {
    title: t("Schach online – gegen Bots oder Freunde", "Chess online – against bots or friends"),
    description: t(
      "Schach im Browser: gegen Bots in fünf Stufen vom Anfänger bis zum Meister oder live gegen einen Freund mit Code, Uhr, Remis-Angebot und Revanche. Kostenlos, ohne Anmeldung.",
      "Chess in your browser: against bots in five levels from beginner to master, or live against a friend with a code, clock, draw offers and rematch. Free, no sign-up."
    ),
  };
};

export default function Page() {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <Schach />
    </Suspense>
  );
}

import type { Metadata } from "next";
import type { Lang } from "@/lib/i18n";
import { SyncPanel } from "@/components/SyncPanel";

export const meta = (lang: Lang): Metadata =>
  lang === "en"
    ? { title: "Your progress on every device", description: "Link Safari, the home-screen app and your other devices so streak and results are the same everywhere.", robots: { index: false } }
    : { title: "Spielstand auf allen Geräten", description: "Verbinde Safari, die App vom Home-Bildschirm und deine anderen Geräte – Serie und Ergebnisse sind überall gleich.", robots: { index: false } };

export default function Spielstand() {
  return <SyncPanel />;
}

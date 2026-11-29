import type { Metadata } from "next";
import { notFound } from "next/navigation";
import P, { meta } from "@/app/_p/turboball";
import { alternates } from "@/lib/seo";
import { ROCKET_FOOTBALL_ENABLED } from "@/lib/turboball/flag";

export const metadata: Metadata = !ROCKET_FOOTBALL_ENABLED ? { robots: { index: false } } : { ...meta("en"), alternates: alternates("/rocket-football", "en") };

export default function Page() {
  if (!ROCKET_FOOTBALL_ENABLED) notFound();
  return <P />;
}

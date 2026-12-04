import type { Metadata } from "next";
import P, { meta } from "@/app/_p/schach";
import { alternates } from "@/lib/seo";

export const metadata: Metadata = { ...meta("de"), alternates: alternates("/schach", "de") };

export default function Page() {
  return <P />;
}

import type { Metadata } from "next";
import P, { meta } from "@/app/_p/schach";
import { alternates } from "@/lib/seo";

export const metadata: Metadata = { ...meta("en"), alternates: alternates("/schach", "en") };

export default function Page() {
  return <P />;
}

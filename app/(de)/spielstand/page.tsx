import type { Metadata } from "next";
import P, { meta } from "@/app/_p/spielstand";

export const metadata: Metadata = meta("de");

export default function Page() {
  return <P />;
}

import type { Metadata } from "next";
import { WorldsExplorer } from "@/components/ledger/worlds-explorer";

const title = "Fly through thousands of possible planets";
const description = "Start on Earth, pull back until the constellations fall apart, and see which possible planets are crossing their stars right now.";
export const metadata: Metadata = { title: `${title} | ASTRA-SENSE`, description, openGraph: { title, description, url: "/worlds", siteName: "ASTRA-SENSE" } };

export default function WorldsPage() {
  return <WorldsExplorer />;
}

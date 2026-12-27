import type { Metadata } from "next";
import { SolarExplorer } from "@/components/ledger/solar-explorer";

const title = "Where are the risky asteroids right now?";
const description = "Watch every asteroid on NASA's risk list move around the Sun, next to Earth and the other planets.";
export const metadata: Metadata = { title: `${title} | ASTRA-SENSE`, description, openGraph: { title, description, url: "/solar-system", siteName: "ASTRA-SENSE" } };

export default function SolarSystemPage() {
  return <SolarExplorer />;
}

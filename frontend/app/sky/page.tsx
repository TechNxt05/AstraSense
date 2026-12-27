import type { Metadata } from "next";
import { SkyExplorer } from "@/components/ledger/sky-explorer";

const title = "What is that in the sky?";
const description = "Point your phone at the sky, or drag and zoom on a computer, and find out which planet, star or nebula you are looking at.";
export const metadata: Metadata = { title: `${title} | ASTRA-SENSE`, description, openGraph: { title, description, url: "/sky", siteName: "ASTRA-SENSE" } };

export default function SkyPage() {
  return <SkyExplorer />;
}

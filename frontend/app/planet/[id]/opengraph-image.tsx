import { pct } from "@/lib/ledger/format";
import { findPlanet } from "@/lib/ledger/objects-server";
import { VERDICT } from "@/lib/objects";
import { shareCard } from "@/lib/share-card";

export { contentType, size } from "@/lib/share-card";
export const alt = "Is this a real planet? The short answer.";

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const hit = await findPlanet(decodeURIComponent((await params).id));
  if (!hit) return shareCard({ question: "Is it a real planet?", answer: "Look it up", tone: "ai" });
  const question = `Is TOI-${hit.toi} a real planet?`;
  if (hit.open) return shareCard({ question, answer: `Our AI says ${pct(hit.open[2])}`, detail: "Nobody knows yet. Astronomers are still checking.", tone: "ai" });
  const v = VERDICT[hit.verdict!.at(2) as string];
  return shareCard({ question, answer: v?.real ? "Yes, it's real." : "No.", detail: v?.real ? "Astronomers have confirmed it." : "Astronomers ruled it out.", tone: v?.real ? "calm" : "watch" });
}

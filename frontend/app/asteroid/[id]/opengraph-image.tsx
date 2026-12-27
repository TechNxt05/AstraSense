import { day } from "@/lib/ledger/format";
import { findAsteroid } from "@/lib/ledger/objects-server";
import { asteroidName, danger } from "@/lib/objects";
import { shareCard } from "@/lib/share-card";

export { contentType, size } from "@/lib/share-card";
export const alt = "Is this asteroid dangerous? The short answer.";

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const hit = await findAsteroid(decodeURIComponent((await params).id));
  if (!hit) return shareCard({ question: "Is that asteroid dangerous?", answer: "Look it up", tone: "ai" });
  const question = `Is asteroid ${asteroidName(hit.des)} dangerous?`;
  if (hit.removed) return shareCard({ question, answer: "No.", detail: `NASA cleared it on ${day(hit.removed[1])}.`, tone: "calm" });
  const d = danger(hit.row![6]);
  return shareCard({ question, answer: `${d.short}.`, detail: hit.row![4] ? `It is about ${Math.round(hit.row![4]!)} metres wide.` : undefined, tone: d.tone });
}

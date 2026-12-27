import { shareCard } from "@/lib/share-card";

export { contentType, size } from "@/lib/share-card";
export const alt = "ASTRA-SENSE: AI that bets on space, and gets graded by reality";
export default function Image() {
  return shareCard({ question: "Solar flares, risky asteroids, possible planets", answer: "AI that bets on space", detail: "And gets graded by reality, in public.", tone: "ai" });
}

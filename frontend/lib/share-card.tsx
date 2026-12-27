import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
const TONE = { calm: "#34D399", watch: "#FBBF24", alert: "#F87171", ai: "#22D3EE" };

const scatter = (i: number, k: number) => { const v = Math.sin((i + 1) * k) * 43758.5453; return v - Math.floor(v); };

/** The picture people see when a link is shared in a chat. Text only, so it stays readable when small. */
export function shareCard({ question, answer, detail, tone }: { question: string; answer: string; detail?: string; tone: keyof typeof TONE }) {
  const stars = Array.from({ length: 70 }, (_, i) => ({ x: scatter(i, 12.9898) * 1200, y: scatter(i, 78.233) * 630, r: 1 + Math.round(scatter(i, 39.425) * 3) }));
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "#050811", color: "white", position: "relative" }}>
        {stars.map((s, i) => <div key={i} style={{ position: "absolute", left: s.x, top: s.y, width: s.r, height: s.r, borderRadius: 9, background: "#64748B" }} />)}
        <div style={{ display: "flex", fontSize: 46, color: "#CBD5E1" }}>{question}</div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: answer.length > 34 ? 74 : answer.length > 22 ? 92 : 116, lineHeight: 1.05, letterSpacing: -2, color: TONE[tone] }}>{answer}</div>
          {detail ? <div style={{ display: "flex", marginTop: 24, fontSize: 38, color: "#E2E8F0" }}>{detail}</div> : null}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 32, color: "#94A3B8" }}><div style={{ display: "flex" }}>ASTRA-SENSE</div><div style={{ display: "flex" }}>astra-sense.vercel.app</div></div>
      </div>
    ), size);
}

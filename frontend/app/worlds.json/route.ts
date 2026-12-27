import { planets, verdicts } from "@/lib/ledger/objects-server";

export const dynamic = "force-static";
const LY = 3.2616;

/** Only what the 3D map draws, so visitors don't download the full tables. */
export async function GET() {
  const [p, v] = await Promise.all([planets(), verdicts()]);
  return Response.json({
    // toi, ra, dec, light-years, our odds, dip time, period, dip hours, error in dip time, error in period
    open: p.rows.filter((r) => r[15] && r[4] !== null && r[5] !== null)
      .map((r) => [r[0], r[4], r[5], Math.round(r[15]! * LY), r[2], r[7], r[9], r[11], r[8] ?? 0, r[10] ?? 0]),
    confirmed: v.rows.filter((r) => (r[2] === "CP" || r[2] === "KP") && r[7] && r[9] !== null && r[10] !== null)
      .map((r) => [r[0], r[9], r[10], Math.round(r[7]! * LY)]),
  });
}

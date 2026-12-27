import { asteroids, orbits } from "@/lib/ledger/objects-server";

export const dynamic = "force-static";

/** Paths of the asteroids on NASA's list now, for the Solar System map. */
export async function GET() {
  const [o, a] = await Promise.all([orbits(), asteroids()]);
  const facts = new Map([...a.rows, ...a.new].map((r) => [r[0], r]));
  return Response.json({
    updated: o.updated,
    rows: o.rows.filter((r) => facts.has(r[0])).map((r) => { const f = facts.get(r[0])!; return [...r.slice(0, 8), f[6], f[4]]; }),
  });
}

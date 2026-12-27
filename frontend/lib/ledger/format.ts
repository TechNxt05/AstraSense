/** 0.0639 -> "6.4%". Never prints "0%" or "100%" for something merely unlikely or likely. */
export function pct(p: number): string {
  const v = p * 100;
  if (v < 0.1) return "<0.1%";
  if (v > 99.9) return ">99.9%";
  return v < 10 || v > 90 ? `${v.toFixed(1)}%` : `${Math.round(v)}%`;
}

export function day(iso: string, withYear = true): string {
  return new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric", month: "short", timeZone: "UTC", ...(withYear ? { year: "numeric" } : {}),
  });
}

export function utc(iso: string): string {
  return `${day(iso)}, ${iso.slice(11, 16)} UTC`;
}

export const num = (n: number) => n.toLocaleString("en-US");

export function oneIn(p: number): string {
  return p > 0 ? `1 in ${Math.round(Number((1 / p).toPrecision(3))).toLocaleString("en-US")}` : "none";
}

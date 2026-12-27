/** Names, web addresses and plain-language readings for single asteroids and planet candidates. */

/** Well-known objects that NASA's lists identify only by number. */
export const NAMES: Record<string, string> = { "99942": "Apophis", "101955": "Bennu", "29075": "1950 DA" };

export const asteroidName = (des: string) => (NAMES[des] ? `${NAMES[des]} (${des})` : des);
export const key = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
export const asteroidHref = (des: string) => `/asteroid/${des.replace(/[^A-Za-z0-9]+/g, "-")}`;
export const planetHref = (toi: string) => `/planet/toi-${toi}`;

export type Tone = "calm" | "watch" | "alert";

/** Tiers follow NASA's own reading of the Palermo scale: below -2 no likely consequences, up to 0 worth monitoring. */
export function danger(palermo: number | null): { tone: Tone; short: string; text: string } {
  if (palermo === null) return { tone: "watch", short: "NASA hasn't rated it yet", text: "NASA lists it but hasn't published a rating we can read. See NASA's page for the latest." };
  if (palermo < -2) return { tone: "calm", short: "No, nothing to worry about", text: "NASA's risk rating puts it in the group with no likely consequences. It is on the list only because its path isn't known perfectly yet." };
  if (palermo < 0) return { tone: "watch", short: "Not a danger now, but worth watching", text: "NASA's risk rating puts it in the small group that deserves careful monitoring. That means keep measuring it, not that an impact is expected." };
  return { tone: "alert", short: "NASA rates this one a concern", text: "This is very rare. Please read NASA's own page for the current facts, because this site updates only once a day." };
}

export function sizeStory(m: number | null): string {
  if (m === null) return "Its size isn't known.";
  if (m < 6) return "About as big as a car. Rocks this small normally burn up as a bright fireball.";
  if (m < 10) return "About as big as a bus. Rocks this small normally break up high in the air.";
  if (m < 25) return "About as big as a house. It would most likely break up in the air. A rock of about 20 m did that over Chelyabinsk, Russia, in 2013, and the shock wave broke windows across the city.";
  if (m < 140) return "Big enough to badly damage a city if it ever hit one.";
  if (m < 1000) return "Big enough to devastate a whole region if it ever hit land.";
  return "Big enough to affect the whole planet if it ever hit.";
}

export function planetSize(rp: number | null): string {
  if (rp === null) return "Its size isn't known yet.";
  if (rp < 0.8) return "Smaller than Earth, if it is real.";
  if (rp < 1.25) return "About the size of Earth, if it is real.";
  if (rp < 2) return "A bit bigger than Earth. Worlds like this are often called super-Earths and may be rocky.";
  if (rp < 4) return "Between Earth and Neptune in size. Our Solar System has nothing like it.";
  if (rp < 8) return "Between Neptune and Saturn in size, so probably mostly gas.";
  if (rp < 20) return "A giant, about as big as Saturn or Jupiter or larger.";
  return "Too big for a normal planet. Something this wide is usually a small star.";
}

export function warmth(teq: number | null): string {
  if (teq === null) return "Not enough data to estimate.";
  const c = teq - 273.15;
  if (c > 1000) return "Hot enough to melt many rocks.";
  if (c > 100) return "Hotter than boiling water.";
  if (c > -60) return "In a range where liquid water might be possible with the right air. That is far from proof of life.";
  return "Freezing cold.";
}

export const VERDICT: Record<string, { real: boolean; text: string }> = {
  CP: { real: true, text: "Astronomers confirmed it as a planet." },
  KP: { real: true, text: "It was already a known planet before NASA's TESS telescope saw it." },
  FP: { real: false, text: "Astronomers checked and ruled it out. Something else caused the dips, such as two stars circling each other." },
  FA: { real: false, text: "It was a false alarm: noise or a glitch rather than something in space." },
};

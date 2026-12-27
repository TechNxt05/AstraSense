/**
 * Every plain-language explanation on the site. The "i" buttons and the Start here page both read
 * from here. Rules: no term that isn't explained, everyday comparisons, and say why it matters.
 */
export interface Explanation {
  title: string;
  what: string;
  why: string;
}

export const EXPLAIN = {
  // ---- the idea
  prediction: {
    title: "Sealed prediction",
    what: "A guess about something nobody knows yet, written down with a percentage and then locked. Think of writing your cricket match prediction on paper and sealing it in an envelope before the toss.",
    why: "Anyone can claim they knew the answer afterwards. Locking the guess first is the only fair way to find out whether an AI is actually good at predicting.",
  },
  answered: {
    title: "Answered",
    what: "How many of our predictions now have a real-world answer. The rest are still waiting: solar ones take a day or two, asteroids 30 days, and planets can take months or years.",
    why: "Only answered predictions can be scored. A small number here means it is too early to trust any score.",
  },
  probability: {
    title: "What a percentage means here",
    what: "If we say 6%, we mean: out of 100 days that look like this one, we expect it to happen on about 6. It is the same idea as a 6% chance of rain.",
    why: "A 6% event can still happen, and that alone doesn't make the forecast wrong. You judge a forecaster over many predictions, not one.",
  },
  average: {
    title: "Past-year average",
    what: "How often this happened over the last year. It is the lazy guess you could make with no skill at all, like saying \"it rains on 1 day in 4 here\" without looking at the sky.",
    why: "If our AI can't beat the lazy guess, it isn't useful. That is why we always show it.",
  },
  noaa: {
    title: "NOAA",
    what: "The US government agency whose experts forecast space weather every day, much like a weather office does for rain. Their forecast is made by professionals watching the Sun around the clock.",
    why: "It is the toughest fair opponent we could find. Matching it would be impressive; beating it would be remarkable.",
  },
  ai_model: {
    title: "AI model",
    what: "A program that studies thousands of past examples with known answers, finds patterns, and uses them on new cases. Ours are small and simple: they weigh about 7 to 15 facts and turn them into a percentage.",
    why: "It isn't magic and it doesn't understand space. It can only repeat patterns it has seen, so it can be surprised by something new.",
  },

  // ---- space weather
  space_weather: {
    title: "Space weather",
    what: "The Sun isn't a calm lamp. It throws out bursts of light and clouds of electrically charged gas. When these reach Earth, we call the effects space weather.",
    why: "Modern life leans on satellites, GPS, radio and power grids, and all of them can be disturbed by it. In March 1989 a solar storm cut power to about 6 million people in Quebec, Canada, for around 9 hours.",
  },
  sun_photo: {
    title: "The Sun right now",
    what: "NASA's Solar Dynamics Observatory is a satellite that photographs the Sun day and night in many kinds of light. This is its newest picture.",
    why: "Flares usually come from the bright, tangled spots. Our AI can't see these pictures, so looking at them gives you something it doesn't have.",
  },
  flare_m: {
    title: "M-class flare",
    what: "A flare is a sudden flash of energy from the Sun. Flares are graded by strength with letters: A, B, C, M, X, and each letter is 10 times stronger than the one before. M is medium-strong, the second-highest grade.",
    why: "An M flare can cause short radio blackouts on the side of Earth facing the Sun. Aircraft over oceans, ships and amateur radio operators notice it. It can't hurt people on the ground.",
  },
  flare_x: {
    title: "X-class flare",
    what: "The strongest grade of solar flare, at least 10 times stronger than the weakest M flare. They are rare: some years have dozens, quiet years have none.",
    why: "An X flare can black out long-distance radio across the whole sunlit side of Earth for an hour or more, and it is sometimes followed by a storm a few days later.",
  },
  storm: {
    title: "Geomagnetic storm",
    what: "Earth is wrapped in an invisible magnetic shield. When a gust of charged gas from the Sun hits it, the shield shakes. Scientists rate the shaking from 0 to 9 on a scale called Kp. From about 5 upward it counts as a storm, and NOAA calls the mildest level G1.",
    why: "Storms make GPS less accurate, strain power grids and drag satellites down: in February 2022 SpaceX lost up to 40 new Starlink satellites after one. They also create auroras. The big storm of May 2024 was photographed from Ladakh, India.",
  },
  utc: {
    title: "UTC",
    what: "One shared world clock that scientists use so nobody mixes up time zones. India is 5 hours 30 minutes ahead of it, so 12:00 UTC is 5:30 PM in Delhi.",
    why: "Our \"tomorrow\" is a UTC day. In India it runs from 5:30 AM to 5:30 AM the next morning.",
  },

  // ---- asteroids
  sentry: {
    title: "NASA's risk list (Sentry)",
    what: "When an asteroid is newly found, astronomers have only seen a tiny piece of its path, so many future paths are possible. If even one of them touches Earth in the next 100 years or so, NASA's Sentry system puts it on this list.",
    why: "Being on the list means \"we need to look more\", not \"it will hit us\". It works like a doctor ordering another test to be safe.",
  },
  clearance: {
    title: "Cleared",
    what: "More observations make the path more certain. When none of the possible paths hit Earth any more, NASA removes the object from the list. That is good news, and it happens to nearly every new entry.",
    why: "In early 2025 asteroid 2024 YR4 made headlines with about a 3% chance of hitting Earth in 2032. Within weeks new observations brought it down to almost nothing. Predicting who gets cleared soon shows which scary headlines will probably fade.",
  },
  impact_chance: {
    title: "Impact chance",
    what: "NASA's own estimate, adding up every possible hit over all the years listed. \"1 in 90,000\" means that if you replayed the future 90,000 times, it would hit in about one of them.",
    why: "This number is NASA's, not ours. We only predict whether the object will leave the list.",
  },
  asteroid_size: {
    title: "Size",
    what: "The estimated width in metres. It is worked out from brightness, so it can be off by about a factor of two: a small shiny rock and a big dark rock look the same from far away.",
    why: "Size decides the damage. The rock that exploded over Chelyabinsk, Russia, in 2013 was only about 20 m wide, and its shock wave broke windows and injured around 1,500 people. Anything of a few metres burns up harmlessly.",
  },
  possible_years: {
    title: "Possible years",
    what: "The years in which at least one possible path touches Earth. Most are many decades away.",
    why: "It shows how much time there is to look again. For most objects the date matters less than getting one more good observation.",
  },
  last_seen: {
    title: "Last seen",
    what: "The last date a telescope measured this object. Small asteroids are visible only for days or weeks when they pass close, then become too faint.",
    why: "If it was last seen years ago, it is effectively lost and can't be cleared until someone finds it again. That is why old entries get very low clearance odds from us.",
  },

  // ---- planets
  candidate: {
    title: "Planet candidate",
    what: "NASA's TESS space telescope watches stars and notes when one dims a little at regular intervals. That could be a planet passing in front, like a moth crossing a street lamp. Until astronomers check, it is only a candidate. TOI means \"TESS Object of Interest\", and the number is its ID.",
    why: "More than 5,000 are waiting and telescope time is scarce. Good guesses about which are real help people check the right ones first.",
  },
  planet: {
    title: "Real planet, or false alarm?",
    what: "Our AI's opinion on whether astronomers will finally call this one a planet. The usual impostors are two stars circling each other, a neighbouring star spoiling the picture, or plain noise.",
    why: "A high number is not a discovery. Only astronomers with follow-up measurements can confirm a planet. Their verdict is what we get graded on.",
  },
  radius: {
    title: "Radius (Earth = 1)",
    what: "How wide the planet would be compared with Earth. 1 is Earth-sized, about 4 is Neptune-sized, about 11 is Jupiter-sized.",
    why: "Much above 20 it is probably not a planet at all but a small star. Small values are the exciting ones, because they may be rocky like Earth.",
  },
  orbit: {
    title: "Orbit",
    what: "How long one trip around its star takes: the planet's year. Earth takes 365 days. Many of these take under 10, because planets close to their star are the easiest to spot.",
    why: "The dimming repeats once per orbit, so this tells you when to look next.",
  },
  temperature: {
    title: "Temperature",
    what: "A rough estimate of how hot the planet would be, from how close it is to its star. It ignores any air the planet may have. By the same sum Earth would be about -18 °C, because our air keeps us warmer.",
    why: "It hints at whether liquid water could exist, though it is far from proof.",
  },
  distance: {
    title: "Light-years",
    what: "A light-year is how far light travels in one year, about 9.5 trillion km. If a star is 127 light-years away, you see it as it was 127 years ago.",
    why: "Nearer stars look brighter, which makes their planets easier to study.",
  },
  magnitude: {
    title: "Star brightness (mag)",
    what: "Astronomers' brightness scale, and it runs backwards: a bigger number means fainter. Your eye can see down to about 6 under a dark sky. Each step of 5 is 100 times fainter.",
    why: "It tells you whether your telescope can see the star. A small one manages about 11 or 12 for this kind of careful measurement.",
  },

  map3d: {
    title: "The 3D map",
    what: "Astronomers measure how far away stars are, so we can place each one in real 3D space instead of on a flat sky. Earth sits in the middle, and you can fly outwards.",
    why: "From home, stars look painted on a dome. Flying out shows that constellations are only a trick of our viewpoint, and how tiny the part of the galaxy we have searched for planets is.",
  },

  sky_view: {
    title: "The sky map",
    what: "Your phone knows which way it is facing, and we know where everything in the sky is at this minute. Putting the two together tells you what you're pointing at. Planets and the Moon are worked out live, and star positions come from a catalogue.",
    why: "That bright dot might be Jupiter, not a star. Phone compasses can be off by 10 degrees or more, about the width of your fist held at arm's length, so check against something you recognise.",
  },
  solar_map: {
    title: "The Solar System map",
    what: "Each dot is an asteroid on NASA's risk list, placed where its path around the Sun puts it on that date. Almost all of them spend their time far from Earth.",
    why: "Paths that look like they cross usually don't. One may pass far above the other, or the two may be there months apart. The drawing can be wrong by about 15 million km, so only NASA's own numbers can say how close a pass will be.",
  },
  spaceship: {
    title: "Your spaceship",
    what: "It flies far faster than light, which no real ship can do. We cheat because space is so empty: Voyager 1, one of the fastest things ever launched, needs about 17,600 years to cover one light-year.",
    why: "It's the quickest way to feel how far apart stars are. Even at this speed, the nearest ones take a moment to reach.",
  },

  // ---- observing
  transit: {
    title: "Transit (the dip)",
    what: "When a planet passes between us and its star, it blocks a little light and the star looks slightly dimmer for an hour or more. You never see the planet itself, only the dip.",
    why: "It is how most known planets were found, and it is within reach of amateurs: a telescope and a camera can record it from a rooftop.",
  },
  timing_error: {
    title: "Timing error",
    what: "How early or late the dip might come. The time was measured on past dips and carried forward, so a small error grows with every orbit, like a watch that loses a second a day.",
    why: "With ±5 minutes you can plan precisely. With ±60 minutes, start much earlier and stay later.",
  },
  height: {
    title: "Lowest height",
    what: "How high the star is above the horizon at its lowest point during the dip. 0° is the horizon, 90° is straight overhead. A fist held at arm's length covers about 10°.",
    why: "Low stars are seen through more air, haze and city glow. Above 30° the picture is steady enough to measure.",
  },
  dimming: {
    title: "Dimming",
    what: "How much of the star's light disappears during the dip. Jupiter crossing our Sun would block about 1%. Earth would block less than 0.01%.",
    why: "A deeper dip is easier to catch. Around 1% is realistic for a careful amateur; 0.1% needs a professional setup.",
  },
  telescope: {
    title: "Telescope size",
    what: "The width of the main mirror or lens. A wider one collects more light, like a wider bucket catches more rain.",
    why: "We use it to hide targets that are too faint or whose dip is too small for you. The limits are rules of thumb.",
  },

  // ---- scoring
  brier: {
    title: "Brier error",
    what: "A penalty for each prediction, between 0 (perfect) and 1 (completely wrong). Say 6% and nothing happens: tiny penalty. Say 6% and it happens: big penalty. The table shows the average, so lower is better.",
    why: "It rewards honesty. Always saying \"0%\" or \"100%\" to look confident gets punished hard the first time it is wrong. Compare within a row, not between rows: rare events always have small numbers.",
  },
  compared: {
    title: "Compared with",
    what: "Our error next to somebody else's on the same days. \"24% less error\" means our penalties were about a quarter smaller. \"Could be luck\" means the gap is too small to be sure, like winning 6 coin tosses out of 10.",
    why: "A score means nothing alone. What matters is whether we beat the lazy guess, and whether we beat the experts.",
  },
  live: {
    title: "Live score",
    what: "Marks for predictions we locked before anyone knew the answer. There is no way to cheat on these.",
    why: "This is the only score that really proves anything. It fills up slowly because reality takes its time.",
  },
  backtest: {
    title: "Backtest",
    what: "A practice exam. We hid several recent years from the AI, let it learn from the older ones, then asked it to predict the hidden ones.",
    why: "It tells us whether a model is worth trying. Practice is easier than the real match, though, so we keep these marks separate from the live score.",
  },
  calibration: {
    title: "Were the odds honest?",
    what: "We gather every time the AI said about 30% and count how often it really happened. If it was about 30 times in 100, the dot sits on the dashed line. Dots above the line mean we were too cautious; below means we exaggerated.",
    why: "A forecaster can sound clever and still have meaningless percentages. This picture shows whether you can take our numbers at face value.",
  },
  versions: {
    title: "Model details",
    what: "For the curious: which data each AI learned from, and its known weaknesses. The code-like name at the end is its version, like an edition number on a book.",
    why: "When we switch to a better model, old predictions stay under the name of the model that made them. No rewriting history.",
  },

  // ---- trust
  ledger: {
    title: "Ledger",
    what: "Our public notebook of predictions. We only add new pages; old pages are never changed or removed. \"Intact\" means a fresh check found every page unchanged.",
    why: "Without it you would have to trust us not to quietly delete the embarrassing misses.",
  },
  sha256: {
    title: "SHA-256 fingerprint",
    what: "A calculation that turns any file into a short code, like a fingerprint for a person. Change one digit in the file and the code becomes completely different.",
    why: "You can check a file without trusting anyone: work out its fingerprint and compare. Your own browser does it when you press the button.",
  },
  chain: {
    title: "Chain",
    what: "Each new page also contains the fingerprint of the page before it, like pages glued together in order. To change an old page you would have to redo every page after it.",
    why: "It makes secret edits obvious. Blockchains use the same trick, but there is no coin or money here.",
  },
  timestamp: {
    title: "Proof of time",
    what: "Every night the latest fingerprint is sent to OpenTimestamps, a free service that records it inside the Bitcoin network, where nobody can change dates. Our code host, GitHub, keeps its own dated copy too.",
    why: "It shows the prediction existed before the answer did, even if you don't trust us at all.",
  },

  // ---- spacecraft lab
  telemetry: {
    title: "Telemetry",
    what: "The stream of readings a spacecraft sends home: temperatures, voltages, motor currents. Think of a smartwatch reporting a patient's pulse all day.",
    why: "Nobody can walk over and look at a spacecraft. These numbers are the only way to notice that something is going wrong. The data here comes from a NASA satellite and the Curiosity Mars rover.",
  },
  detectors: {
    title: "Detectors",
    what: "Five ways to spot a strange reading. The first three are simple rules: \"is this far from normal?\" The last two are small neural networks that learn how the signal usually behaves and complain when it surprises them.",
    why: "Fancy isn't always better. Testing them side by side shows whether the neural networks earn their extra effort.",
  },
  detector_scores: {
    title: "Reading this table",
    what: "Caught: real problems it noticed. Precision: of all its alarms, how many were real. F1: one mark that balances both, from 0 to 1, higher is better. Normal data flagged: how often it cried wolf.",
    why: "A detector that always shouts catches everything and is useless, because engineers stop listening. The good one catches problems and stays quiet otherwise.",
  },
} as const satisfies Record<string, Explanation>;

export type ExplainId = keyof typeof EXPLAIN;

export const CHAPTERS: Array<{ id: string; title: string; intro: string; items: ExplainId[] }> = [
  { id: "idea", title: "The basic idea", intro: "Start here. Everything else builds on these.", items: ["prediction", "probability", "ai_model", "average", "noaa", "answered"] },
  { id: "sun", title: "The Sun and space weather", intro: "What we predict every single day.", items: ["space_weather", "sun_photo", "flare_m", "flare_x", "storm", "utc"] },
  { id: "asteroids", title: "Asteroids", intro: "Why most scary headlines fade away.", items: ["sentry", "clearance", "impact_chance", "asteroid_size", "possible_years", "last_seen", "solar_map"] },
  { id: "planets", title: "Planets around other stars", intro: "Thousands of possible worlds waiting for a verdict.", items: ["candidate", "planet", "radius", "orbit", "temperature", "distance", "magnitude", "map3d", "spaceship"] },
  { id: "observing", title: "Observing it yourself", intro: "For the Observe tonight page.", items: ["sky_view", "transit", "dimming", "timing_error", "height", "telescope"] },
  { id: "scores", title: "How we are graded", intro: "Reading the Scoreboard.", items: ["brier", "compared", "calibration", "live", "backtest", "versions"] },
  { id: "trust", title: "Why you can trust it", intro: "How we stop ourselves from cheating.", items: ["ledger", "sha256", "chain", "timestamp"] },
  { id: "spacecraft", title: "The spacecraft lab", intro: "A side experiment with real spacecraft readings.", items: ["telemetry", "detectors", "detector_scores"] },
];

/** Everyday words for a probability. */
export function inWords(p: number): string {
  if (p < 0.01) return "Extremely unlikely";
  if (p < 0.1) return "Very unlikely";
  if (p < 0.35) return "Unlikely";
  if (p <= 0.65) return "Could go either way";
  if (p <= 0.9) return "Likely";
  return "Very likely";
}

/** 0.064 -> "about 6 in 100". Small odds switch to thousands so they never read as "0 in 100". */
export function outOf(p: number): string {
  if (p < 0.001) return "fewer than 1 in 1,000";
  return p < 0.015 ? `about ${Math.round(Number((p * 100).toFixed(1)) * 10)} in 1,000` : `about ${Math.min(Math.round(p * 100), 99)} in 100`;
}

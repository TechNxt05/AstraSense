import {
  Activity, Binoculars, BookOpen, Compass, FlaskConical, Gauge, Globe2, Moon, Orbit, Rocket, Satellite, Settings, ShieldCheck,
  Sparkles, Sun, Telescope, Trophy, type LucideIcon,
} from "lucide-react";

export interface NavItem {
  id: string;
  label: string;
  shortLabel: string;
  href: string;
  icon: LucideIcon;
  section: "core" | "modules" | "platform";
  status?: "Experimental" | "Planned" | "In Development" | "Operational";
}

// Engine, Mars and Earth pages still exist but stay out of the menu until they do something real.
const LAB = Boolean(process.env.NEXT_PUBLIC_API_BASE_URL);

const ALL_ITEMS: Array<NavItem & { lab?: boolean }> = [
  { id: "tonight", label: "Tonight's predictions", shortLabel: "Tonight", href: "/", icon: Moon, section: "core" },
  { id: "worlds", label: "Fly through in 3D", shortLabel: "3D star map", href: "/worlds", icon: Rocket, section: "core" },
  { id: "sky", label: "Point at the sky", shortLabel: "Sky map, stars, constellations", href: "/sky", icon: Binoculars, section: "core" },
  { id: "solar-system", label: "Asteroids in motion", shortLabel: "Solar System", href: "/solar-system", icon: Globe2, section: "core" },
  { id: "learn", label: "Start here", shortLabel: "Help, meaning, glossary", href: "/learn", icon: BookOpen, section: "core" },
  { id: "scoreboard", label: "Scoreboard", shortLabel: "Scoreboard", href: "/scoreboard", icon: Trophy, section: "core" },
  { id: "observe", label: "Observe tonight", shortLabel: "Observe", href: "/observe", icon: Telescope, section: "core" },
  { id: "space-weather", label: "Space weather", shortLabel: "Space weather", href: "/space-weather", icon: Sun, section: "modules" },
  { id: "asteroid-tracker", label: "Risky asteroids", shortLabel: "Asteroids", href: "/asteroid-tracker", icon: Orbit, section: "modules" },
  { id: "exoplanet", label: "Planet candidates", shortLabel: "Planets", href: "/exoplanet", icon: Sparkles, section: "modules" },
  { id: "verify", label: "Verify the ledger", shortLabel: "Verify", href: "/verify", icon: ShieldCheck, section: "platform" },
  { id: "spacecraft", label: "Spacecraft lab", shortLabel: "Spacecraft", href: "/spacecraft", icon: Satellite, section: "platform", status: "Experimental" },
  { id: "lab", label: "Research lab", shortLabel: "Lab", href: "/lab", icon: FlaskConical, section: "platform", lab: true },
  { id: "settings", label: "Settings", shortLabel: "Settings", href: "/settings", icon: Settings, section: "platform", lab: true },
];

/** Single-object pages belong to the list they came from. */
const PARENT: Array<[string, string]> = [["/asteroid/", "/asteroid-tracker"], ["/planet/", "/exoplanet"]];
export function isActive(href: string, pathname: string): boolean {
  const at = PARENT.find(([p]) => pathname.startsWith(p))?.[1] ?? pathname;
  return href === "/" ? at === "/" : at === href || at.startsWith(`${href}/`);
}

/** Pages that are empty without the FastAPI backend appear only when one is configured. */
export const NAV_ITEMS: NavItem[] = ALL_ITEMS.filter((i) => LAB || !i.lab);

export const MODULE_ICON_MAP: Record<string, LucideIcon> = {
  "spacecraft-telemetry": Satellite,
  "engine-health": Gauge,
  "mars-terrain": Compass,
  "exoplanet-finder": Sparkles,
  "earth-observation": Globe2,
  "asteroid-tracker": Orbit,
  default: Activity,
};

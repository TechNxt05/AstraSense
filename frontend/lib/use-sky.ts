import { useQuery } from "@tanstack/react-query";
import type { SkyObject } from "./skymath";
import { direction, type Sky } from "./worlds";

type Star = [ra: number, dec: number, mag: number, ci: number, ly: number, hip: number, name?: string];
type Deep = [id: string, name: string, kind: string, ra: number, dec: number, mag: number, arcmin: number, wiki: string];
const get = async <T,>(url: string) => { const r = await fetch(url); if (!r.ok) throw new Error(`HTTP ${r.status}`); return (await r.json()) as T; };

export const useFigures = () => useQuery({ queryKey: ["sky"], queryFn: () => get<Sky>("/sky/stars.json"), staleTime: Infinity });

/** Every naked-eye star, nebula, cluster and constellation. These don't move, so they are built once. */
export const useCatalog = () => useQuery({
  queryKey: ["catalog"], staleTime: Infinity,
  queryFn: async (): Promise<{ stars: SkyObject[]; deep: SkyObject[] }> => {
    const c = await get<{ stars: Star[]; deep: Deep[] }>("/sky/catalog.json");
    return {
      stars: c.stars.map(([ra, dec, mag, ci, ly, hip, name], i) => ({
        id: hip ? `HIP ${hip}` : `star-${i}`, name: name ?? (hip ? `Star HIP ${hip}` : "Unnamed star"), kind: "Star", v: direction(ra, dec), ra, dec, mag, ci, size: 0,
        far: ly ? `${ly.toLocaleString("en-US")} light-years away` : undefined, wiki: name ? [`${name} (star)`, name] : [],
      })),
      deep: c.deep.map(([id, name, kind, ra, dec, mag, arcmin, wiki]) => ({ id, name: name || id, kind, v: direction(ra, dec), ra, dec, mag, size: arcmin / 60, wiki: [wiki] })),
    };
  },
});

export interface WikiFacts { title: string; text: string; url: string; image?: { src: string; w: number; h: number } }
interface WikiPage { title: string; missing?: boolean; extract?: string; description?: string; thumbnail?: { source: string; width: number; height: number }; pageprops?: { disambiguation?: string } }
const SPACE = /star|constellation|planet|moon|satellite|galax|nebula|cluster|solar|remnant|asterism|black hole|milky way|binary|pulsar/i;

/** Picture and a few sentences from Wikipedia. Tries each title and skips pages about something else with the same name. */
export const useWiki = (titles: string[]) => useQuery({
  queryKey: ["wiki", ...titles], enabled: titles.length > 0, staleTime: Infinity, retry: 1,
  queryFn: async (): Promise<WikiFacts | null> => {
    for (const t of titles) {
      const q = new URLSearchParams({ action: "query", format: "json", formatversion: "2", origin: "*", redirects: "1", prop: "extracts|pageimages|description|pageprops",
        ppprop: "disambiguation", exintro: "1", explaintext: "1", exsentences: "3", pithumbsize: "640", titles: t });
      const p = (await get<{ query?: { pages?: WikiPage[] } }>(`https://en.wikipedia.org/w/api.php?${q}`)).query?.pages?.[0];
      if (!p || p.missing || !p.extract || p.pageprops?.disambiguation !== undefined || !SPACE.test(`${p.description ?? ""} ${p.extract.slice(0, 300)}`)) continue;
      return { title: p.title, text: p.extract.replace(/\s*\([^()]*[ˈˌəɪʊ/][^()]*\)/g, "").trim(), url: `https://en.wikipedia.org/wiki/${encodeURIComponent(p.title.replace(/ /g, "_"))}`,
        image: p.thumbnail && { src: p.thumbnail.source, w: p.thumbnail.width, h: p.thumbnail.height } };
    }
    return null;
  },
});

/** A square photo of any patch of sky from the Digitized Sky Survey, north up. Same flat projection as our own view. */
export const skyPhoto = (ra: number, dec: number, fov: number, px = 700) =>
  `https://alasky.cds.unistra.fr/hips-image-services/hips2fits?${new URLSearchParams({ hips: "CDS/P/DSS2/color", width: String(px), height: String(px), fov: fov.toFixed(3), projection: "TAN", coordsys: "icrs", ra: ra.toFixed(3), dec: dec.toFixed(3), format: "jpg" })}`;

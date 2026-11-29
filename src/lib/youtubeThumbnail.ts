import { createHash } from "node:crypto";
import { imageMetadata } from "astro/assets/utils";

export interface YouTubeThumbnail {
  key: string;
  src: string;
  width: number;
  height: number;
  data: ArrayBuffer;
}

// YouTube can return a 120 × 90 placeholder, sometimes even with HTTP 200.
// Require the real dimensions of each tier before accepting its JPEG bytes.
const candidates = [
  { name: "maxresdefault", width: 1280, height: 720 },
  { name: "sddefault", width: 640, height: 480 },
  { name: "hqdefault", width: 480, height: 360 },
  { name: "mqdefault", width: 320, height: 180 },
] as const;

export function createYouTubeThumbnailLoader(fetcher: typeof fetch = fetch) {
  // One request sequence per video in this build. Never persist a fallback
  // selection: a later build must try maxres again if it has become available.
  const cache = new Map<string, Promise<YouTubeThumbnail | null>>();

  const load = async (id: string): Promise<YouTubeThumbnail | null> => {
    const signal = AbortSignal.timeout(10_000);
    for (const candidate of candidates) {
      try {
        const response = await fetcher(`https://i.ytimg.com/vi/${id}/${candidate.name}.jpg`, {
          signal,
          cache: "no-store",
          headers: { "Cache-Control": "no-cache" },
        });
        if (!response.ok || response.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "image/jpeg") {
          await response.body?.cancel();
          continue;
        }
        const data = await response.arrayBuffer();
        const bytes = new Uint8Array(data);
        const { width, height, format } = await imageMetadata(bytes);
        if (format !== "jpg" || width < candidate.width || height < candidate.height) continue;
        const hash = createHash("sha256").update(bytes).digest("hex").slice(0, 16);
        const key = `${id}-${hash}`;
        return { key, src: `/youtube-thumbnails/${key}.jpg`, width, height, data };
      } catch {
        // A missing, malformed or unavailable tier must not break the page.
        if (signal.aborted) break;
      }
    }
    return null;
  };

  return (id: string): Promise<YouTubeThumbnail | null> => {
    if (!/^[a-zA-Z0-9_-]{11}$/.test(id)) return Promise.resolve(null);
    if (!cache.has(id)) cache.set(id, load(id));
    return cache.get(id)!;
  };
}

export const getYouTubeThumbnail = createYouTubeThumbnailLoader();

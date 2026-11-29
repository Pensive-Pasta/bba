// Keep in sync with bba-cms/schemaTypes/youtubeUrl.js.
// Only extract an ID from known URL shapes; never use CMS input as an iframe URL.
export function youtubeVideoId(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  try {
    const url = new URL(value.trim());
    if (!["https:", "http:"].includes(url.protocol) || url.username || url.password || url.port) return null;
    let id: string | null = null;
    if (["youtube.com", "www.youtube.com", "m.youtube.com"].includes(url.hostname) && url.pathname === "/watch") {
      id = url.searchParams.get("v");
    } else if (["youtu.be", "www.youtu.be"].includes(url.hostname) && /^\/[^/]+\/?$/.test(url.pathname)) {
      id = url.pathname.split("/")[1];
    }
    return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

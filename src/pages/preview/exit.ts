import type {APIRoute} from "astro";
import {previewError, previewHeaders} from "../../lib/preview";
import {PREVIEW_COOKIE} from "../../lib/previewSession";

export const prerender = false;

export const POST: APIRoute = async ({request, url, cookies}) => {
  if (request.headers.get("origin") !== url.origin) return previewError("Invalid request origin", 403);
  const data = await request.formData();
  const target = String(data.get("returnTo") || "/");
  const safe = /^\/(?:work|studio|insights|contact|legal)?\/?$/.test(target) ||
    /^\/(work|insights)\/[a-z0-9]+(?:-[a-z0-9]+)*\/?$/.test(target);
  cookies.delete(PREVIEW_COOKIE, {path: "/preview"});
  return new Response(null, {status: 303, headers: {...previewHeaders, Location: safe ? target : "/"}});
};

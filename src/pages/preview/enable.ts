import type {APIRoute} from "astro";
import {validatePreviewUrl} from "@sanity/preview-url-secret";
import {previewClient, previewError, previewHeaders, previewSigningSecret} from "../../lib/preview";
import {createPreviewSession, PREVIEW_COOKIE, PREVIEW_TTL} from "../../lib/previewSession";

export const prerender = false;

export const GET: APIRoute = async ({request, cookies, url}) => {
  if (!url.searchParams.get("sanity-preview-secret")) return previewError("Missing preview access secret.", 401);
  try {
    const key = previewSigningSecret();
    const {isValid, redirectTo} = await validatePreviewUrl(previewClient(), request.url);
    // Only allow clean document preview paths; never redirect to arbitrary URLs
    // or retain the access secret in the address bar.
    if (!isValid || !redirectTo || !/^\/preview\/document\/[A-Za-z0-9_.-]+\/?$/.test(redirectTo)) {
      return previewError("Invalid or expired preview link. Open Preview again from Sanity Studio.", 401);
    }
    cookies.set(PREVIEW_COOKIE, createPreviewSession(key), {
      httpOnly: true, secure: url.protocol === "https:", sameSite: "lax",
      path: "/preview", maxAge: PREVIEW_TTL,
    });
    return new Response(null, {status: 303, headers: {...previewHeaders, Location: redirectTo}});
  } catch {
    return previewError("Preview could not be enabled. Check the server preview configuration and Sanity token.", 503);
  }
};

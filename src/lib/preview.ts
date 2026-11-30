import {createClient} from "@sanity/client";
import {getSecret} from "astro:env/server";
import type {AstroCookies} from "astro";
import {PREVIEW_COOKIE, validPreviewSession} from "./previewSession";

export const previewHeaders = {
  "Cache-Control": "private, no-store, max-age=0",
  "CDN-Cache-Control": "no-store",
  "Netlify-CDN-Cache-Control": "no-store",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
  "Referrer-Policy": "no-referrer",
  "X-Frame-Options": "DENY",
};

export const previewPages = {
  homePage: "/", workPage: "/work", studioPage: "/studio",
  insightPage: "/insights", contactPage: "/contact", legalPage: "/legal",
} as const;

export function previewSigningSecret() {
  const secret = getSecret("SANITY_PREVIEW_SESSION_SECRET");
  if (!secret || secret.length < 32) throw new Error("Preview signing secret is not configured");
  return secret;
}

export function previewClient() {
  const token = getSecret("SANITY_API_TOKEN");
  if (!token) throw new Error("Preview Sanity token is not configured");
  return createClient({
    projectId: import.meta.env.PUBLIC_SANITY_PROJECT_ID,
    dataset: "production",
    apiVersion: "2025-02-19",
    perspective: "drafts",
    useCdn: false,
    token,
  });
}

export function previewError(message: string, status: number) {
  return new Response(message, {status, headers: previewHeaders});
}

export function previewAccessError(cookies: AstroCookies) {
  try {
    if (validPreviewSession(cookies.get(PREVIEW_COOKIE)?.value, previewSigningSecret())) return null;
    return previewError("Preview access has expired or is missing. Open Preview again from Sanity Studio.", 401);
  } catch {
    return previewError("Preview is not configured. Contact the website administrator.", 503);
  }
}

export function publicDocumentPath(type: string, slug?: string) {
  if (type in previewPages) return previewPages[type as keyof typeof previewPages];
  const section = type === "project" ? "work" : "insights";
  return slug && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug.trim())
    ? `/${section}/${slug.trim()}/` : `/${section}/`;
}

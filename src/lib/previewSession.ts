import {createHmac, timingSafeEqual} from "node:crypto";

export const PREVIEW_COOKIE = "bba_preview";
export const PREVIEW_TTL = 60 * 60;

function signature(payload: string, secret: string) {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

// Only the server holds the signing key. A browser-written mode=true cookie
// must never grant access to drafts. Sessions expire even if cookies persist.
export function createPreviewSession(secret: string, now = Date.now()) {
  const payload = String(Math.floor(now / 1000) + PREVIEW_TTL);
  return `${payload}.${signature(payload, secret)}`;
}

export function validPreviewSession(value: string | undefined, secret: string, now = Date.now()) {
  if (!value || !/^\d{10}\.[A-Za-z0-9_-]{43}$/.test(value)) return false;
  const [payload, supplied] = value.split(".");
  const expected = signature(payload, secret);
  const remaining = Number(payload) - Math.floor(now / 1000);
  return remaining > 0 && remaining <= PREVIEW_TTL &&
    timingSafeEqual(Buffer.from(supplied), Buffer.from(expected));
}

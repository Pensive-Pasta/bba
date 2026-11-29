import { responsiveHeroImage, heroVideos } from "./heroMedia.ts";
import type { HeroImage, HeroVideo } from "../types/HeroMedia";
import { imageAlt } from "./imageAlt.ts";

export interface LandingContent {
  landingHeading?: string | null;
  landingText?: string | null;
  heroImage?: HeroImage | null;
  heroVideo?: HeroVideo | null;
  mobileHeroImage?: HeroImage | null;
  mobileHeroVideo?: HeroVideo | null;
  landingFallbackProject?: {
    title?: string;
    postCode?: string;
    heroImage?: HeroImage | null;
  } | null;
}

function usableImage(image?: HeroImage | null) {
  try { return image?.asset?.url && /^https?:$/.test(new URL(image.asset.url).protocol) ? image : undefined; }
  catch { return undefined; }
}

function prepareImage(image?: HeroImage | null) {
  return {
    ...responsiveHeroImage(image, "/images/copper.jpg"),
    alt: image ? imageAlt(image) : "Copper-clad rear extension and garden behind a brick terraced house.",
  };
}

export function landingMedia(content: LandingContent | null | undefined) {
  const fallback = usableImage(content?.landingFallbackProject?.heroImage);
  const configuredImage = usableImage(content?.heroImage);
  const mobileImage = usableImage(content?.mobileHeroImage);
  const desktop = prepareImage(configuredImage || fallback);
  const mobile = mobileImage ? prepareImage(mobileImage) : desktop;
  const videos = heroVideos(content?.heroVideo, content?.mobileHeroVideo, Boolean(mobileImage));
  const hasConfiguredMedia = Boolean(configuredImage || mobileImage || videos.desktop || videos.mobile);
  return {
    desktop,
    mobile,
    videos,
    fallbackProject: !hasConfiguredMedia && fallback ? content?.landingFallbackProject : undefined,
    heading: content?.landingHeading?.trim() || "Progressive places\nfor living, working,\nlearning and community.",
    text: content?.landingText?.trim() || "",
  };
}

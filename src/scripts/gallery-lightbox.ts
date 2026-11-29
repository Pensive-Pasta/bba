import PhotoSwipeLightbox from "photoswipe/lightbox";
import { galleryTapAction } from "./gallery-lightbox-actions";

export function createGalleryLightbox(gallery: HTMLElement) {
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const lightbox = new PhotoSwipeLightbox({
    gallery,
    children: "a[data-gallery-image]",
    pswpModule: () => import("photoswipe"),
    preload: [1, 1],
    loop: false,
    bgClickAction: "close",
    tapAction: galleryTapAction,
    showAnimationDuration: reducedMotion ? 0 : 200,
    hideAnimationDuration: reducedMotion ? 0 : 200,
    zoomAnimationDuration: reducedMotion ? 0 : 200,
    // Equal padding keeps every image centred.
    padding: { top: 48, bottom: 48, left: 16, right: 16 },
  });
  lightbox.init();
  return lightbox;
}

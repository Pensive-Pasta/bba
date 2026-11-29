import type { APIRoute, GetStaticPaths } from "astro";
import { sanity } from "../../lib/sanityClient";
import { getYouTubeThumbnailUrlsQuery } from "../../lib/queries";
import { youtubeVideoId } from "../../lib/youtube";
import { getYouTubeThumbnail, type YouTubeThumbnail } from "../../lib/youtubeThumbnail";

// Static binary assets: visitors never contact YouTube to fetch a thumbnail.
export const getStaticPaths = (async () => {
  const documents = await sanity.fetch<Array<{ urls: Array<string | null> | null }>>(getYouTubeThumbnailUrlsQuery);
  const ids = new Set(documents.flatMap(({ urls }) => urls ?? [])
    .map(youtubeVideoId).filter((id): id is string => id !== null));
  const thumbnails = await Promise.all([...ids].map(getYouTubeThumbnail));
  return thumbnails.filter((thumbnail): thumbnail is YouTubeThumbnail => thumbnail !== null)
    .map((thumbnail) => ({ params: { file: thumbnail.key }, props: { thumbnail } }));
}) satisfies GetStaticPaths;

export const GET: APIRoute = ({ props }) => {
  const { thumbnail } = props as { thumbnail: YouTubeThumbnail };
  return new Response(thumbnail.data, { headers: { "Content-Type": "image/jpeg" } });
};

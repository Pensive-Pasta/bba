import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import { loadEnv } from "vite";
import { resolveDeployment, isSitemapPage } from "./src/lib/deployment.ts";

const deployment = resolveDeployment({ ...loadEnv(process.env.NODE_ENV || "production", process.cwd(), ""), ...process.env });

export default defineConfig({
  site: deployment.siteOrigin,
  // Astro emits same-origin thumbnails at build time, so visitors do not
  // contact YouTube until they explicitly load an embedded player.
  image: { remotePatterns: [{ protocol: "https", hostname: "i.ytimg.com", pathname: "/vi/**" }] },
  vite: {
    define: {
      "import.meta.env.BBA_INDEXING_ENABLED": JSON.stringify(deployment.allowIndexing),
      "import.meta.env.BBA_ANALYTICS_ENABLED": JSON.stringify(deployment.allowAnalytics),
    },
  },
  integrations: deployment.allowIndexing ? [sitemap({ filter: isSitemapPage })] : [],
});

import { defineConfig } from "astro/config";
import netlify from "@astrojs/netlify";
import sitemap from "@astrojs/sitemap";
import { loadEnv } from "vite";
import { resolveDeployment, isSitemapPage } from "./src/lib/deployment.ts";

const deployment = resolveDeployment({ ...loadEnv(process.env.NODE_ENV || "production", process.cwd(), ""), ...process.env });

export default defineConfig({
  site: deployment.siteOrigin,
  output: "static",
  adapter: netlify({ imageCDN: false, devFeatures: { edgeFunctions: false } }),
  vite: {
    define: {
      "import.meta.env.BBA_INDEXING_ENABLED": JSON.stringify(deployment.allowIndexing),
      "import.meta.env.BBA_ANALYTICS_ENABLED": JSON.stringify(deployment.allowAnalytics),
    },
  },
  integrations: deployment.allowIndexing ? [sitemap({ filter: isSitemapPage })] : [],
});

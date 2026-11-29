# Astro Starter Kit: Minimal

## Production launch configuration

The confirmed production canonical origin is `https://www.wearebba.co.uk`, preserving the
current public URL. Read-only checks found the apex domain redirects to www. The older
checkout setting used the apex domain; the preferred local setting now explicitly uses www.
The application does not hardcode a fallback domain. Set the same confirmed origin in hosting
and retain the apex-to-www redirect before launch.

| Setting | Behaviour |
| --- | --- |
| `PUBLIC_PRODUCTION_SITE_URL` | Set to `https://www.wearebba.co.uk` in every context. Preferred HTTPS canonical origin, with no path/query. |
| `PUBLIC_SITE_URL` | Existing legacy fallback for the canonical origin. It must also be a production URL. |
| Netlify `CONTEXT` | Only `production` enables indexing. Branch deploys, Deploy Previews, preview servers and local development remain noindex. |
| `BBA_DEPLOYMENT_ENV` | Outside Netlify, explicitly set `production` for an indexable production build. Default is development/noindex. |
| `PUBLIC_ALLOW_INDEXING` | Retired and ignored. A leftover staging `false` cannot silently noindex production; `true` cannot index previews. |

If Netlify's production `URL` disagrees with the canonical origin, the build fails with a
configuration error. Preview hostnames cannot be used as canonical origins. A Netlify
Preview Server always stays noindex, even with inherited production variables.

Production builds produce `robots.txt` and a sitemap containing only generated, legitimate
public pages. The enquiry form and 404 page stay noindex and outside the sitemap. Staging
builds produce no sitemap, but allow crawling so search engines can read the noindex meta
directive, following [Google's noindex guidance](https://developers.google.com/search/docs/crawling-indexing/block-indexing).
Canonicals, Open Graph URLs and structured-data URLs always use the configured public origin.

The Sanity client uses the published perspective. Project routes additionally require the
enabled case-study flag, a valid slug, hero media and real editorial text. Insight listings
and routes use Sanity's publication status and require a valid route slug. Article content
and display dates do not control visibility or indexing. Publishing an index-only Project
cannot create a detail route.
CMS publication reaches this static site on its next build; no deployment is performed by
the metadata update scripts.

## Google Analytics 4 and cookie consent

The public GA4 measurement ID is `G-BFFV43RLQZ`, configured in
`src/layouts/BaseLayout.astro`. No GA environment variable or dependency is needed.
The former optional `PUBLIC_GA_MEASUREMENT_ID` setting is no longer used.

The existing banner and footer **Cookie settings** button are retained. Preferences use
the host-only `bba_cookie_consent` cookie (`accepted` or `rejected`), with a 180-day expiry,
`Path=/`, `SameSite=Lax`, and `Secure` on HTTPS. Unknown/missing preferences show the banner
and do not load Google scripts. Rejected preferences also never load GA. Accepted saved
preferences resume analytics on the next eligible page load. If preference storage is
blocked, acceptance fails closed and analytics stays off.

`src/scripts/cookie-consent.ts` initialises the Google tag once per document, only after
acceptance. There are no Google preconnects, tracking scripts, analytics requests, or
consent-mode pings before acceptance. Advertising storage, advertising personalisation and
Google signals are disabled. No GTM, custom events or manual page views are added.

Withdrawing consent immediately sets Google's `ga-disable-G-BFFV43RLQZ` flag, discards
queued commands and deletes root-path GA cookies at host-only, www and parent-domain
scopes (`_ga`, `_ga_*` and legacy `_gid`, `_gat*`, `_gac_*`). The saved rejection is followed
by a full reload, which unloads GA's timers/listeners; removing its script alone would
not unload already-executed JavaScript. Reopening settings without changing the choice
does not send another page view. Consent is also rechecked on Astro page loads, window
focus and bfcache restoration.

### Production and Netlify configuration

Analytics requires all three checks:

- A production build (`import.meta.env.PROD`, so `astro dev` stays off).
- The existing deployment resolver selects `production`, with the canonical origin
  exactly `https://www.wearebba.co.uk`. Netlify `CONTEXT` takes precedence over the
  non-Netlify `BBA_DEPLOYMENT_ENV` fallback; Preview Servers always stay off.
- The visitor's actual origin is exactly `https://www.wearebba.co.uk`. Even a copied
  production build cannot track on localhost, Netlify URLs, staging or another port.

Keep `PUBLIC_PRODUCTION_SITE_URL=https://www.wearebba.co.uk` in Netlify and keep the
production custom domain configured there. Netlify supplies `CONTEXT`; no new Netlify
variables or secrets are required. Retain the apex-to-www redirect. Branch deploys and
Deploy Previews remain off even if they inherit production environment settings.

### Page views and release verification

The shared `BaseLayout` uses Astro `ClientRouter`, which navigates via the browser History
API. GA4 enhanced measurement owns the initial page view and subsequent history page
views, including project pages and back/forward navigation. The consent script never
repeats `gtag('config', ...)` on `astro:page-load`, even if Astro removes the dynamic
Google script element during a swap. In GA4 **Admin > Data streams > Web > Enhanced
measurement > Page views > Show advanced settings**, keep **Page loads** and **Page
changes based on browser history events** enabled. Enhanced measurement being enabled
alone does not confirm that its individual history option is enabled.

This follows [Google's recommended History API approach for SPAs](https://developers.google.com/analytics/devguides/collection/ga4/single-page-applications)
and [Google's analytics opt-out flag](https://developers.google.com/tag-platform/security/guides/privacy).
The existing initial-project-brief route deliberately omits the footer/banner. The controller
is loaded by the shared layout, so saved acceptance is respected on direct entry there too;
missing/rejected consent never loads GA. No change was made to that route's consent interface.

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

Automated tests exercise first/return visits, acceptance/rejection, settings reopening,
withdrawal while the tag is loading, cookie cleanup, consent expiry, Astro remounts and
production/hostname guards. They inspect the script/command boundary using browser doubles;
they do not execute Google's library or prove receipt in GA4. Run `npm run test`,
`npm run check` and `npm run build`. There is no configured lint script.

After deployment, use a fresh browser profile with DevTools Network open and **Preserve
log** enabled. Filter for `googletagmanager`, `google-analytics`, and `collect`:

1. With no saved preference, browse between pages: no Google analytics requests.
2. Accept analytics: one `gtag/js?id=G-BFFV43RLQZ` load and one initial `page_view`.
   In GA4 **Reports > Realtime**, confirm the visit appears.
3. Navigate Work > a project > another page, then back/forward. Check one `page_view`
   per route change with the correct location/referrer; GA can batch events into a request.
   Opening cookie settings or accepting again must not add a page view.
4. Reload with saved acceptance: analytics resumes. Start fresh and reject, then reload:
   analytics remains absent and the banner stays dismissed.
5. With analytics accepted, use **Cookie settings > Reject analytics**: the page reloads,
   GA cookies disappear and no further analytics is sent. Previously sent requests remain
   visible in Preserve log and cannot be recalled.
6. Repeat acceptance on a Deploy Preview, branch/staging host and localhost: no analytics.

For event-level inspection, connect a production browser session using Google's Tag
Assistant, accept analytics, and inspect **Admin > Data display > DebugView**. Confirm
`page_view` location/referrer as you navigate and standard enhanced measurement events.
Debug mode is not enabled for normal visitors. Live receipt and Google's automatic-event
behaviour must be confirmed after deployment; local tests deliberately send no live data.

## Pre-launch review — 25 November 2026

The SEO pass added shared metadata defaults/overrides, correctly sized social images with
crop/hotspot handling, safe JSON-LD serialization, Article dates/identity, a skip link,
keyboard menu focus management, visible focus outlines, image-description fallbacks and
explicit decorative-image support. Existing brand colours and approved content were preserved.

Sanity updates: missing descriptions on the eight enabled case studies and the completed
Olly Roffe article; two inspected article images and four team portraits; an inspected,
face-focused article share image; and removal of a stray closing quote from Work's description.
The backed-up, revision-locked CMS script verifies that other fields and documents are unchanged.

### Editorial items requiring review

Five legacy published Insights still contain Lorem ipsum. They remain visible in the listing,
have working detail routes and appear in the production sitemap because they are published.
Update their content or unpublish them editorially before launch if they are not ready:

- BBA appointed to 20-home Passivhaus development.
- Can we design for a more progressive kind of rural life?
- BBA shortlisted in Architect of the Year Awards.
- How to achieve planning on inter-urban sites.
- The Pumps in Northamptonshire on site.

The Process page still uses five grey placeholder illustrations; these are now correctly
decorative rather than misleading descriptions copied from step headings. Replace or remove
them when approved imagery is available. The Olly portrait is only 384 × 545 pixels; a larger
approved source would improve social-card sharpness. No architectural or image details were
invented from filenames. Existing manually entered descriptions and image text were retained.

### Known contrast issues — colours unchanged pending approval

Normal-sized text needs 4.5:1 contrast. Qualifying large text (24px regular or about 18.7px
bold) and meaningful UI boundaries need 3:1. The approved brand blue `#178FE4` against white
is 3.45:1: retain it for qualifying large text and decorative uses.

| Affected use | Components | Smallest recommendation, not applied |
| --- | --- | --- |
| Normal blue text on white | `TextBlock`, `WorkHeader`, `ProjectIndexTable`, `Breadcrumbs`, `PeopleGrid`, contact/other body copy via the shared body colour | An opt-in text-only blue such as `#106FB2` gives 5.33:1 on white. Leave the main brand colour unchanged. |
| Small white text on brand blue | Footer, header menu copyright/legal text, active `AnimatedPills` labels | Review existing dark text for footer/menu copy, or a darker fill confined to the small active control. No global palette change. |
| White Insight card text on pastel fills | `InsightCard`: green 1.93:1, pink 2.01:1, orange 1.80:1 | Use existing dark foreground text for these labels, preserving tile colours. |
| White text over project photography/tints | `ProjectCard`, `ProjectVideoPreview` | Review each state/image and approve local text backing if needed; a reliable ratio cannot be inferred from the base colour alone. |

These remain documented accessibility issues, not blockers to finishing the other launch
work. No colour change is authorised by this report. Do not claim full WCAG AA compliance
without resolving them and completing manual keyboard/screen-reader and visual review.

The alt-text policy follows [W3C's image decision tree](https://www.w3.org/WAI/tutorials/images/decision-tree/).
The Article metadata follows [Google's Article guidance](https://developers.google.com/search/docs/appearance/structured-data/article).

```sh
npm create astro@latest -- --template minimal
```

[![Open in StackBlitz](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/withastro/astro/tree/latest/examples/minimal)
[![Open with CodeSandbox](https://assets.codesandbox.io/github/button-edit-lime.svg)](https://codesandbox.io/p/sandbox/github/withastro/astro/tree/latest/examples/minimal)
[![Open in GitHub Codespaces](https://github.com/codespaces/badge.svg)](https://codespaces.new/withastro/astro?devcontainer_path=.devcontainer/minimal/devcontainer.json)

> 🧑‍🚀 **Seasoned astronaut?** Delete this file. Have fun!

## 🚀 Project Structure

Inside of your Astro project, you'll see the following folders and files:

```text
/
├── public/
├── src/
│   └── pages/
│       └── index.astro
└── package.json
```

Astro looks for `.astro` or `.md` files in the `src/pages/` directory. Each page is exposed as a route based on its file name.

There's nothing special about `src/components/`, but that's where we like to put any Astro/React/Vue/Svelte/Preact components.

Any static assets, like images, can be placed in the `public/` directory.

## 🧞 Commands

All commands are run from the root of the project, from a terminal:

| Command                   | Action                                           |
| :------------------------ | :----------------------------------------------- |
| `npm install`             | Installs dependencies                            |
| `npm run dev`             | Starts local dev server at `localhost:4321`      |
| `npm run build`           | Build your production site to `./dist/`          |
| `npm run preview`         | Preview your build locally, before deploying     |
| `npm run astro ...`       | Run CLI commands like `astro add`, `astro check` |
| `npm run astro -- --help` | Get help using the Astro CLI                     |

## 👀 Want to learn more?

Feel free to check [our documentation](https://docs.astro.build) or jump into our [Discord server](https://astro.build/chat).

## YouTube content blocks

Project and Insight `contentBlocks` support `youtubeVideoBlock` alongside the existing
text, image and gallery blocks. Both detail queries project `url` and `caption`; the shared
`ContentBlock.astro` renderer preserves array order and alternating alignment. Leading
Project text still goes into the introduction; a video starts the remaining media flow.
Invalid/missing video URLs are omitted like other unfinished blocks.

In Sanity, add **YouTube Video** in **Content Blocks** (Project: **Case Study** tab),
paste a `https://www.youtube.com/watch?v=7RHrlLThTTo` or
`https://youtu.be/7RHrlLThTTo` link, optionally add a caption and drag the block into place.
The preview shows the caption and video ID. Query/share parameters are accepted, but only
the validated video ID reaches the player; timestamps and playlists are not carried over.
URL parsing must stay in sync with `bba-cms/schemaTypes/youtubeUrl.js`.

`YouTubeVideo.astro` uses the existing half-width desktop/full-width mobile layout, gutters
and caption style. The 16:9 frame reserves space before and after loading. Astro downloads
and optimises `i.ytimg.com` thumbnails at build time and serves lazy WebP images from this
site, avoiding visitor requests to Google before activation. Builds therefore need access
to YouTube's thumbnail host as well as Sanity. No YouTube API or player script is added.

The existing consent cookie and banner control **Google Analytics only**. Analytics
acceptance does not authorise YouTube, and rejecting analytics does not prevent a visitor
from explicitly requesting a video. Each player has an inline privacy notice and a native
**Load YouTube video** button: activation is a separate choice for that video only. It
creates one `youtube-nocookie.com` iframe, moves focus into it and starts playback where
browser policy permits. **Stop video** removes that iframe and returns focus to the load
button. It does not clear third-party cookies or undo data already sent. No video choice
is stored, shared across embeds, or carried to another page. Astro navigation disconnects
and unloads players. Without JavaScript a direct YouTube link remains available.

Privacy-enhanced mode is not a blanket promise of cookie compliance. The inline notice
links to Google's privacy policy; keep the CMS Legal Information page's description of
third-party video processing consistent with this behaviour before launch. See
[YouTube's embed guidance](https://support.google.com/youtube/answer/171780?hl=en-GB) and
[the ICO's consent guidance](https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/guidance-on-the-use-of-storage-and-access-technologies/how-do-we-manage-consent-in-practice/).

Deploy both the Studio schema changes and the Astro frontend before publishing a video
block. Publish the edited document and rebuild the static frontend to make the video live.
No content migration or extra environment variables are needed.

Checks: `npm test`, `npm run check`, `npm run build`. The YouTube tests cover URL handling,
query fields, editor order/introduction boundaries, no player before interaction,
independent embeds, stop/reload, focus transfer and custom-element disconnection.

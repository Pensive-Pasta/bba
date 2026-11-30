# Sanity draft preview

Public routes remain static and use the published perspective. Only `/preview/*`
runs on demand through the official Netlify adapter. The shared page components
render both versions; preview fetches saved drafts (and draft references) from the
production dataset. A Preview action never publishes a content document.

## Configuration

In Netlify, ensure these values apply to the **`staging` branch** (or the
Branch deploys/all-contexts value), not only Production or Deploy Previews.
`https://staging--wearebba.netlify.app` is a branch deploy. Scope and deploy
context are separate settings; both must match. After changing values, deploy
staging again so the functions receive them.

| Variable | Scope | Value |
| --- | --- | --- |
| `SANITY_API_TOKEN` | Builds and Functions | A Sanity Viewer token with draft-read access to the production dataset, including preview-secret documents. Reuse the existing variable; never prefix it with `PUBLIC_`. |
| `SANITY_PREVIEW_SESSION_SECRET` | Functions | A random secret of at least 32 characters, for example the output of `openssl rand -hex 32`. Rotating this invalidates all preview sessions. |
| `PUBLIC_SANITY_PROJECT_ID` | Builds | Keep the existing BBA project ID, `9s2ar5mb`. |
| `SANITY_API_VERSION` | Builds | Keep the existing API version used by the published-content client. The preview client pins `2025-02-19`. |
| `PUBLIC_PRODUCTION_SITE_URL` | Builds | Keep `https://www.wearebba.co.uk`, including on staging. |

### Manually deployed Studio

`bba-cms/.env.production` is tracked and contains only public configuration:

```dotenv
SANITY_STUDIO_PREVIEW_ORIGIN=https://staging--wearebba.netlify.app
```

The Preview action reads `process.env.SANITY_STUDIO_PREVIEW_ORIGIN`. Sanity
substitutes it into the browser bundle when building Studio. Both `sanity build`
and `sanity deploy` default to **production mode**, so `.env.production` is the
correct file for our manual `npx sanity deploy` workflow. This is independent of
Netlify's Production, Branch deploys and Deploy Previews contexts: the production
Studio build can deliberately open the staging frontend.

Do not set `SANITY_ACTIVE_ENV` to `staging` when deploying this configuration;
that would select `.env.staging` instead. An existing shell value for
`SANITY_STUDIO_PREVIEW_ORIGIN`, or `.env.production.local`, can override the
tracked value. Shell environment values have highest priority. Keep API tokens
and the session signing secret out of all `SANITY_STUDIO_*` variables, which are
publicly bundled. Studio uses the editor's existing Sanity login, not the
frontend's Viewer token.

Both repositories ignore local `.env*` files; only the CMS's public
`.env.production` is allowlisted for Git. To use a local frontend while running
`sanity dev`, set `SANITY_STUDIO_PREVIEW_ORIGIN=http://localhost:4321` in the CMS's
ignored `.env.development.local`. Keep frontend server secrets in its ignored
`.env` file.

Sanity's [environment-variable documentation](https://www.sanity.io/docs/studio/environment-variables)
and Netlify's [scope/context documentation](https://docs.netlify.com/build/environment-variables/overview/)
explain the independent configuration systems.

Editors need permission to create and clean up `sanity.previewUrlSecret` draft
documents using their existing Studio session. Standard editor roles normally
provide this; check any custom role. No new frontend CORS entry is required for
server-side Sanity requests. Allow pop-ups for the Studio origin.

No webhooks, deployment controls or build hooks are added. Release the frontend
and Studio code once to enable the feature; subsequent draft changes need no build.

### Hosted testing prerequisites and release order

- Confirm Netlify branch deploys include `staging`, with build command `npm run build`, publish directory `dist`, and Node 24. The official adapter packages the preview function automatically.
- The existing Viewer API token is sufficient for server-side draft/preview-secret reads; the frontend does not need a write token. Ensure the token belongs to BBA's project and both secrets are available in the scopes/context above. The signing secret must be at least 32 characters.
- Keep `PUBLIC_PRODUCTION_SITE_URL=https://www.wearebba.co.uk` on staging; do not set it to the staging host or override Netlify's automatic `CONTEXT`. Staging remains noindex with analytics disabled.
- Ensure editors can sign into `https://wearebba.sanity.studio` and allow its pop-ups. A site-wide Netlify access gate, if enabled, must also be passed in that browser before previewing. No iframe configuration or staging CORS entry is needed for this new-tab/server-side workflow.
- Push **`bba-site`'s `staging` branch first** and wait for that branch deploy to finish. Opening `https://staging--wearebba.netlify.app/preview/enable` without a secret should return 401 with noindex/no-store headers. This confirms route deployment only; the real Studio Preview link verifies token/session configuration. A 404 means the new route is not deployed; a 503 during the real handshake indicates a server configuration or Sanity access problem.
- Then push **`bba-cms`'s `main` branch** for source control and manually run `npx sanity deploy` from `bba-cms`. Pushing this repo does not deploy Studio. Reload the hosted Studio after deployment, wait for a document to finish saving, and use Preview to test the complete secret/session handshake.
- Do not push or merge the frontend's `main` branch for this test. No production build hook or publication webhook changes are required.

## Access and behaviour

Preview opens in a new tab and exchanges Sanity's one-hour preview secret for a
signed, one-hour HttpOnly/SameSite=Lax cookie, restricted to `/preview` and Secure
on HTTPS. Each preview page checks the signature and expiry. Secret parameters
are removed from the destination URL. Clean preview URLs do not grant access to
another browser. Preview responses, including access errors, are `noindex` and
`private, no-store`; previews have no canonical/structured data or analytics and
are excluded from sitemaps. Public queries never switch perspective based on a cookie.

Preview document URLs use the document ID, so missing/changed slugs do not prevent
preview. Projects can be previewed before enabling their page or adding required
media/copy. Supported internal links stay in preview; links to non-CMS pages such
as Process leave preview. Exit clears the cookie and opens the published document
URL, or the section index for an unpublished document. Refresh loads the latest
saved Sanity changes. Publishing still updates production only on its next build.

Dataset asset URLs remain accessible to anyone who has the URL, independently of
document publication; preview authentication protects rendered document content.

## Manual browser checklist

- Edit each singleton Page; Preview must show its saved draft while the public URL stays unchanged.
- Create an unpublished Project with no slug, no hero, no text and its page disabled; Preview must open without publishing it.
- Create an unpublished Insight, then preview it. Refresh after editing without publishing.
- Change an existing Project/Insight's copy and slug. Its ID-based preview must still work; Exit must use its published slug.
- Check draft project references on Home/Work, images/crops/captions, galleries in both layouts, text/links, hero media and a newly added YouTube video.
- Navigate among supported preview pages, use Refresh and Exit, and check browser back/forward navigation.
- Open a clean preview URL in a private window: it must deny access. Invalid/expired links and forged cookies must also fail.
- Inspect response headers for `no-store` and `X-Robots-Tag`, page source for `noindex`, and browser requests for absence of a Sanity API token or analytics.
- Publish only the intended document in Studio. Preview should fall back to its published version; production should remain unchanged until a separate build.

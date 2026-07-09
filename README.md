# 💸 Take my money!

**A charity-impact directory that ranks verified charities by how much good every dollar does.**

Live site: **https://take-my-mo-b7e50632-oleksiig.wix-site-host.com**

Each organization gets a **Make a Difference Index (MDI)** score from 0–100, computed from transparency, efficiency, cost-per-outcome, urgency, and directness. Browse, filter, and compare organizations, see exactly what your money buys ("$30 = combat tourniquet"), and donate directly on the charity's own site — **this site never processes payments**.

## Stack

- [Astro 5](https://astro.build) — full SSR (`output: "server"`) on [Wix Managed Headless](https://dev.wix.com/docs/go-headless) (`@wix/astro`, `@wix/astro-pages`, `@wix/cloud-provider-fetch-adapter`)
- React 18 islands for interactive parts (browse filters, compare view, impact calculator, 3D globe via `react-globe.gl`)
- Tailwind CSS v4
- Wix Data (CMS collections) + Wix Blog (`@wix/blog`, rendered with `@wix/ricos`)

## Routes

| Route | What it does |
|---|---|
| `/` | 302 locale redirect (cookie → `Accept-Language` → `en`) |
| `/[locale]/` | Home: hero, 3D globe with org markers, featured orgs |
| `/[locale]/orgs` | Browse: server-rendered org list + client-side filters |
| `/[locale]/orgs/[slug]` | Organization detail: MDI breakdown, impact calculator, verification, donate link-out |
| `/[locale]/compare` | Side-by-side comparison (client island) |
| `/[locale]/methodology` | MDI methodology reference |
| `/[locale]/blog`, `/[locale]/blog/[slug]` | Wix Blog (posts are English-only) |
| `/api/orgs` | Machine-readable JSON: all organizations, categories, impact units |
| `/sitemap.xml`, `/sitemap-pages.xml` | Dynamic sitemap (all locales, orgs, blog posts, hreflang alternates) |
| `/robots.txt` | Allow-all + explicit AI-crawler welcome + sitemap pointers |
| `/llms.txt`, `/llms-full.txt` | [llms.txt](https://llmstxt.org) site descriptions for LLM agents, generated live from the CMS |

## CMS collections (Wix Data)

- **`organizations`** — name, slug, geo (lat/lng), category slugs, donate/website URLs, MDI sub-scores, and JSON side-fields stored as TEXT (`auditsJson`, `ratingsJson`, `socialLinksJson`)
- **`categories`** — slug, icon, order
- **`impactUnits`** — `orgSlug`, `amountUsd`, label ("$X = outcome")

Localized CMS fields use per-locale columns (`tagline_en` / `tagline_uk` / `tagline_he`, etc.), resolved by `localized()` in `src/lib/i18n-content.ts` with English fallback. All data access goes through `loadSiteData()` in `src/lib/orgs.ts` (parallel queries, 60-second module cache).

## MDI methodology

```
MDI = 0.25·Transparency + 0.25·Efficiency + 0.20·CostPerOutcome + 0.15·Urgency + 0.15·Directness
```

Each sub-score is 0–100; weights live in `src/lib/mdi.ts` (single source of truth for both the seed script and the UI). Tiers: 90+ exceptional, 80+ strong, 65+ good.

## i18n

English (`/en/`), Ukrainian (`/uk/`), Hebrew (`/he/`, RTL via CSS logical properties). Locale lives in the first path segment; the root redirects using the `tmm_locale` cookie, then `Accept-Language`. UI strings in `src/i18n/{en,uk,he}.json` via `t()` / `tPlural()`.

## SEO & LLM discoverability

- Canonical, Open Graph (incl. `og:image`), Twitter cards, and `hreflang` alternates on every page (absolute URLs forced to `https` behind the Wix proxy — see `canonicalOrigin()` in `src/lib/seo.ts`)
- JSON-LD structured data: `WebSite`/`Organization` (home), `NGO` + `BreadcrumbList` (org detail), `CollectionPage` (browse/blog), `BlogPosting` (posts)
- Self-served dynamic sitemap and robots.txt (the Wix-platform defaults are bypassed with `wix({ robots: false })`)
- `llms.txt` + `llms-full.txt` for LLM agents, plus the `/api/orgs` JSON endpoint
- Blog posts are English-only, so `/uk/…` and `/he/…` renderings canonicalize to the `/en/` URL

## Development

```bash
npm install
npm run dev        # wix dev — local dev server
npm run build      # wix build
npm run release    # deploy the frontend to the live site
```

Seeding (idempotent upserts by slug; computes `mdiScore` from `src/lib/mdi.ts`):

```bash
node scripts/seed.mjs        # organizations, categories, impact units
node scripts/seed-blog.mjs   # blog mission post
```

CMS edits go live immediately — `npm run release` is only needed for frontend changes.

The OG share image is generated once from `scripts/og/og-default.svg`:

```bash
npx @resvg/resvg-js-cli scripts/og/og-default.svg public/og/og-default.png
```

## Notes

- **Compliance:** donations are external link-outs only; the site never collects or processes payments. (Some listed organizations, e.g. Come Back Alive, procure military equipment — payment processing on-site would violate most PSP terms.)
- **`package-lock.json` is gitignored** — it resolves against an internal registry. Regenerate against `registry.npmjs.org` before committing one.
- Globe textures are self-hosted NASA Blue Marble assets in `public/globe/`.

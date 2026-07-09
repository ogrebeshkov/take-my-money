import type { APIRoute } from "astro";
import { canonicalOrigin } from "../lib/seo";
import { buildSitemapXml } from "../lib/sitemap";

export const GET: APIRoute = async ({ request }) => {
  const xml = await buildSitemapXml(canonicalOrigin(new URL(request.url)));
  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=300, s-maxage=3600",
    },
  });
};

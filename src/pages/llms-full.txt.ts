import type { APIRoute } from "astro";
import { buildLlmsFullTxt } from "../lib/llms";
import { canonicalOrigin } from "../lib/seo";

export const GET: APIRoute = async ({ request }) => {
  const body = await buildLlmsFullTxt(canonicalOrigin(new URL(request.url)));
  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300, s-maxage=3600",
    },
  });
};

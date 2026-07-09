import type { APIRoute } from "astro";
import { loadSiteData } from "../../lib/orgs";

export const GET: APIRoute = async () => {
  try {
    const data = await loadSiteData();
    return new Response(JSON.stringify(data), {
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "public, max-age=60, s-maxage=300",
      },
    });
  } catch (err) {
    console.error("api/orgs failed", err);
    return new Response(JSON.stringify({ orgs: [], categories: [], units: [], error: "unavailable" }), {
      status: 503,
      headers: { "Content-Type": "application/json" },
    });
  }
};

import type { APIRoute } from "astro";
import { canonicalOrigin } from "../lib/seo";

const AI_CRAWLERS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-User",
  "Claude-SearchBot",
  "anthropic-ai",
  "PerplexityBot",
  "Perplexity-User",
  "Google-Extended",
  "Applebot-Extended",
  "CCBot",
  "meta-externalagent",
];

export const GET: APIRoute = ({ request }) => {
  const origin = canonicalOrigin(new URL(request.url));
  const body = [
    "# take-my-money app robots",
    "",
    "User-agent: *",
    "Allow: /",
    "",
    "# AI / LLM crawlers — explicitly welcome",
    ...AI_CRAWLERS.map((ua) => `User-agent: ${ua}`),
    "Allow: /",
    "",
    `Sitemap: ${origin}/sitemap.xml`,
    `Sitemap: ${origin}/sitemap-pages.xml`,
    "",
  ].join("\n");
  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300, s-maxage=3600",
    },
  });
};

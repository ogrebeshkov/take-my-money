#!/usr/bin/env node
/**
 * Idempotent Wix Blog seeder for "Take my money!".
 *
 * - Mints a site-scoped REST token via the Wix CLI (in-process only, never written to disk).
 * - Installs the Wix Blog app (tolerates "already installed").
 * - Fetches an author memberId (Blog V3 requires real author attribution).
 * - Creates ONE published mission post with Ricos rich content — skipped if it already exists.
 *
 * Run: node scripts/seed-blog.mjs
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const { siteId } = JSON.parse(readFileSync(join(root, "wix.config.json"), "utf8"));
if (!siteId) throw new Error("siteId missing from wix.config.json");

const BLOG_APP_ID = "14bcded7-0066-7c35-14d7-466cb3f09103";
const POST_TITLE = "Take my money! Why we built a map of maximum-impact giving";

console.log(`Minting site token for ${siteId}…`);
const token = execFileSync("npx", ["-y", "@wix/cli@latest", "token", "--site", siteId], {
  encoding: "utf8",
}).trim().split("\n").pop().trim();
if (!token || token.length < 20) throw new Error("Token mint failed");

const HEADERS = {
  Authorization: `Bearer ${token}`,
  "wix-site-id": siteId,
  "Content-Type": "application/json",
};

async function call(method, url, body, { retryOnce = true } = {}) {
  const res = await fetch(url, {
    method,
    headers: HEADERS,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json;
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = { raw: text };
  }
  if (!res.ok) {
    // Transient after fresh app install: async-identity 401, provisioning 403/404/5xx.
    const transient = [401, 403, 404].includes(res.status) || res.status >= 500;
    if (retryOnce && transient) {
      console.log(`  transient ${res.status} on ${url} — retrying once in 5s…`);
      await new Promise((r) => setTimeout(r, 5000));
      return call(method, url, body, { retryOnce: false });
    }
    const err = new Error(`${method} ${url} → ${res.status}: ${text.slice(0, 500)}`);
    err.status = res.status;
    err.body = text;
    throw err;
  }
  return json;
}

// Ricos helpers — TEXT is always a leaf inside a PARAGRAPH; containers get unique ids.
let nid = 0;
const id = () => `n${++nid}`;
const text = (t) => ({ type: "TEXT", id: "", nodes: [], textData: { text: t, decorations: [] } });
const p = (t) => ({ type: "PARAGRAPH", id: id(), nodes: [text(t)], paragraphData: {} });
const h2 = (t) => ({ type: "HEADING", id: id(), nodes: [text(t)], headingData: { level: 2 } });
const quote = (t) => ({
  type: "BLOCKQUOTE",
  id: id(),
  nodes: [{ type: "PARAGRAPH", id: id(), nodes: [text(t)], paragraphData: {} }],
  blockquoteData: { indentation: 1 },
});
const bullets = (items) => ({
  type: "BULLETED_LIST",
  id: id(),
  nodes: items.map((t) => ({
    type: "LIST_ITEM",
    id: id(),
    nodes: [{ type: "PARAGRAPH", id: id(), nodes: [text(t)], paragraphData: {} }],
  })),
});

const richContent = {
  nodes: [
    p(
      "A $10 donation can buy a combat tourniquet that stops a bleed-out, a week of shelter food for a rescued dog, or a hot meal for a family that lost everything. The same $10 can also disappear into overhead and never reach anyone. The difference is not generosity — it is information. \"Take my money!\" exists to close that information gap.",
    ),
    h2("The problem: generosity without a map"),
    p(
      "When war or disaster dominates the news, millions of people want to help right now. But choosing where to give is genuinely hard: Is this organization real? Do they publish audits? How much of my dollar reaches the front line, the shelter, the food bank? Most people don't have hours to research — so they either give blindly or don't give at all. Both outcomes waste goodwill.",
    ),
    h2("Our answer: the Make a Difference Index"),
    p(
      "Every organization in our directory gets an MDI score from 0 to 100 — a single number that answers \"how much good does one dollar do here?\" It is a weighted blend of five criteria:",
    ),
    bullets([
      "Transparency (25%) — independent audits, watchdog ratings, public financial reports.",
      "Efficiency (25%) — the share of spending that goes to programs, not overhead.",
      "Cost per outcome (20%) — does the organization publish what a concrete result costs?",
      "Urgency (15%) — is the work life-saving right now, or long-term development?",
      "Directness (15%) — how many intermediaries stand between your dollar and the outcome.",
    ]),
    p(
      "Every sub-score is published on each organization's page together with our reasoning and source links, and the full rubric lives on the Methodology page. We show our work — if you disagree with a score, you can see exactly why we gave it.",
    ),
    h2("Why we never touch your money"),
    p(
      "Take my money! is a directory, not a payment processor. Every donate button leads straight to the organization's own official donation page. No fees taken, no funds held, no middleman added — which also means one less place for your card data to live, and zero percent skimmed off your gift.",
    ),
    quote("Small money, big difference — every dollar lands where it does the most good."),
    h2("Who is listed today"),
    p(
      "We launched with eleven verified organizations: Ukrainian frontline, medical and civilian aid (Come Back Alive, UNITED24, Hospitallers, Nova Ukraine, Razom), Israeli emergency response and food security (Magen David Adom, United Hatzalah, IsraAID, Leket Israel), and war-zone animal rescue (UAnimals, Happy Paw). Each entry shows what your money buys — try the impact calculator on any organization page.",
    ),
    h2("Three languages, one mission"),
    p(
      "The site speaks English, Ukrainian and Hebrew — including full right-to-left layout — because the people closest to these crises should be able to use it natively.",
    ),
    p(
      "Browse the directory, compare organizations side by side, and when you find the one that moves you — well, you know what to say: take my money!",
    ),
  ],
};

console.log("Installing Wix Blog app…");
try {
  await call(
    "POST",
    "https://www.wixapis.com/apps-installer-service/v1/app-instance/install",
    {
      tenant: { tenantType: "SITE", id: siteId },
      appInstance: { appDefId: BLOG_APP_ID, enabled: true },
    },
    { retryOnce: false },
  );
  console.log("  Blog app installed.");
} catch (err) {
  if (/already/i.test(err.body ?? "")) {
    console.log("  Blog app already installed — OK.");
  } else {
    throw err;
  }
}

console.log("Fetching author memberId…");
const membersRes = await call(
  "GET",
  "https://www.wixapis.com/members/v1/members?fieldsets=PUBLIC&paging.limit=1",
);
const memberId = membersRes.members?.[0]?.id;
if (!memberId) {
  throw new Error(`No site members found — cannot attribute post author. Response: ${JSON.stringify(membersRes).slice(0, 300)}`);
}
console.log(`  author memberId: ${memberId}`);

console.log("Checking for existing mission post…");
const existing = await call("GET", "https://www.wixapis.com/blog/v3/posts?paging.limit=50");
const already = (existing.posts ?? []).find((post) => post.title === POST_TITLE);
if (already) {
  console.log(`= post already exists (slug: ${already.slug}) — nothing to do.`);
} else {
  console.log("Creating mission post (publish: true)…");
  const created = await call("POST", "https://www.wixapis.com/blog/v3/draft-posts", {
    draftPost: { title: POST_TITLE, memberId, richContent },
    publish: true,
  });
  console.log(`+ created draft post id: ${created.draftPost?.id ?? "?"}`);
}

const verify = await call("GET", "https://www.wixapis.com/blog/v3/posts?paging.limit=50");
const live = (verify.posts ?? []).find((post) => post.title === POST_TITLE);
if (!live) throw new Error("Verification failed: mission post not in published posts list");
console.log(`✔ published post live — slug: ${live.slug}, minutesToRead: ${live.minutesToRead}`);

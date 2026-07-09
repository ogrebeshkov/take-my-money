import { posts } from "@wix/blog";
import { MDI_WEIGHTS } from "./mdi";
import { loadSiteData, type SiteData, type Org } from "./orgs";
import { absUrl } from "./seo";

/**
 * llms.txt / llms-full.txt builders (https://llmstxt.org) — plain-markdown
 * site descriptions for LLM agents, generated live from the CMS. English only.
 */

const SUMMARY = [
  "> Charity-impact directory that ranks verified charities by the Make a Difference",
  "> Index (MDI, 0-100) — a transparent estimate of how much good every donated dollar",
  "> does. Donations always link out to the charity's own donation page; this site",
  "> never processes money. Content available in English (/en/), Ukrainian (/uk/) and",
  "> Hebrew (/he/); the data below uses the English URLs.",
].join("\n");

const MDI_FORMULA = `MDI = ${Object.entries(MDI_WEIGHTS)
  .map(([k, w]) => `${w}·${k[0].toUpperCase()}${k.slice(1)}`)
  .join(" + ")} (each sub-score 0-100)`;

function en(item: Record<string, unknown>, field: string): string {
  const v = item[`${field}_en`];
  return typeof v === "string" ? v : "";
}

interface PostCard {
  slug?: string;
  title?: string;
  excerpt?: string;
}

async function loadPosts(): Promise<PostCard[]> {
  try {
    const res = await posts.queryPosts({ fieldsets: ["URL"] }).descending("firstPublishedDate").limit(50).find();
    return res.items as PostCard[];
  } catch (err) {
    console.error("llms: queryPosts failed", err);
    return [];
  }
}

async function loadData(): Promise<SiteData> {
  try {
    return await loadSiteData();
  } catch (err) {
    console.error("llms: loadSiteData failed", err);
    return { orgs: [], categories: [], units: [] };
  }
}

function header(): string {
  return `# Take my money!\n\n${SUMMARY}\n`;
}

function blogSection(list: PostCard[], origin: string): string {
  if (!list.length) return "";
  const lines = list
    .filter((p) => p.slug && p.title)
    .map((p) => `- [${p.title}](${absUrl(origin, `/en/blog/${p.slug}`)})${p.excerpt ? `: ${p.excerpt}` : ""}`);
  return `\n## Blog\n\n${lines.join("\n")}\n`;
}

export async function buildLlmsTxt(origin: string): Promise<string> {
  const [data, postList] = await Promise.all([loadData(), loadPosts()]);
  const orgs = [...data.orgs].sort((a, b) => b.mdiScore - a.mdiScore);

  const orgLines = orgs.map((o) => {
    const tagline = en(o, "tagline");
    return `- [${o.name}](${absUrl(origin, `/en/orgs/${o.slug}`)})${tagline ? `: ${tagline}` : ""} — MDI ${o.mdiScore}/100, ${o.country}. Donate: ${o.donateUrl}`;
  });

  return [
    header(),
    `## Organizations (ranked by MDI)\n`,
    orgLines.join("\n"),
    `\n## Methodology\n`,
    `- [MDI methodology](${absUrl(origin, "/en/methodology")}): ${MDI_FORMULA}`,
    blogSection(postList, origin),
    `\n## Data\n`,
    `- [Machine-readable dataset](${origin}/api/orgs): full JSON — organizations, categories, impact units`,
    `- [llms-full.txt](${origin}/llms-full.txt): expanded organization profiles`,
    `- [Sitemap](${origin}/sitemap-pages.xml)`,
    ``,
  ].join("\n");
}

function orgSection(o: Org, data: SiteData, origin: string): string {
  const lines: string[] = [`## ${o.name}`, ""];
  const tagline = en(o, "tagline");
  if (tagline) lines.push(`> ${tagline}`, "");

  lines.push(`- URL: ${absUrl(origin, `/en/orgs/${o.slug}`)}`);
  lines.push(`- Website: ${o.websiteUrl}`);
  lines.push(`- Donate: ${o.donateUrl}`);
  lines.push(`- Country: ${o.country}`);
  if (o.foundedYear) lines.push(`- Founded: ${o.foundedYear}`);
  if (o.taxDeductibility.length) lines.push(`- Tax-deductible in: ${o.taxDeductibility.join(", ")}`);
  const cats = o.categorySlugs
    .map((s) => en(data.categories.find((c) => c.slug === s) ?? {}, "label"))
    .filter(Boolean);
  if (cats.length) lines.push(`- Categories: ${cats.join(", ")}`);
  if (o.contactEmail) lines.push(`- Contact: ${o.contactEmail}`);

  lines.push("", `### MDI score: ${o.mdiScore}/100`, "");
  lines.push(`- Transparency: ${o.mdiTransparency} (weight ${MDI_WEIGHTS.transparency})`);
  lines.push(`- Efficiency: ${o.mdiEfficiency} (weight ${MDI_WEIGHTS.efficiency})`);
  lines.push(`- Cost per outcome: ${o.mdiCostPerOutcome} (weight ${MDI_WEIGHTS.costPerOutcome})`);
  lines.push(`- Urgency: ${o.mdiUrgency} (weight ${MDI_WEIGHTS.urgency})`);
  lines.push(`- Directness: ${o.mdiDirectness} (weight ${MDI_WEIGHTS.directness})`);

  const desc = en(o, "description");
  if (desc) lines.push("", "### About", "", desc);

  const units = data.units.filter((u) => u.orgSlug === o.slug).sort((a, b) => a.order - b.order);
  if (units.length) {
    lines.push("", "### What your money buys", "");
    for (const u of units) lines.push(`- $${u.amountUsd} = ${en(u, "label")}`);
  }

  const verification: string[] = [];
  if (typeof o.programExpenseRatio === "number")
    verification.push(`- Program expense ratio: ${Math.round(o.programExpenseRatio * 100)}%`);
  for (const a of o.audits) verification.push(`- Audit: ${a.auditor} (${a.year})${a.url ? ` — ${a.url}` : ""}`);
  if (o.ratings.charityNavigator) verification.push(`- Charity Navigator: ${o.ratings.charityNavigator}/4`);
  if (o.ratings.guideStar) verification.push(`- GuideStar: ${o.ratings.guideStar}`);
  if (o.ratings.charityWatch) verification.push(`- CharityWatch: ${o.ratings.charityWatch}`);
  if (o.lastVerifiedDate) verification.push(`- Last verified: ${o.lastVerifiedDate}`);
  if (verification.length) lines.push("", "### Verification", "", ...verification);

  return lines.join("\n");
}

export async function buildLlmsFullTxt(origin: string): Promise<string> {
  const data = await loadData();
  const orgs = [...data.orgs].sort((a, b) => b.mdiScore - a.mdiScore);
  return [
    header(),
    `Methodology: ${MDI_FORMULA} — details at ${absUrl(origin, "/en/methodology")}`,
    `Machine-readable JSON: ${origin}/api/orgs`,
    "",
    orgs.map((o) => orgSection(o, data, origin)).join("\n\n---\n\n"),
    "",
  ].join("\n");
}

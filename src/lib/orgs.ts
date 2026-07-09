import { items } from "@wix/data";

/** Normalized organization record (JSON side-fields parsed). */
export interface Org {
  _id: string;
  slug: string;
  name: string;
  country: string;
  lat: number;
  lng: number;
  categorySlugs: string[];
  orgSize: string;
  foundedYear?: number;
  taxDeductibility: string[];
  socialLinks: Record<string, string>;
  audits: { auditor: string; year: number; url: string }[];
  ratings: { charityNavigator?: number; guideStar?: string; charityWatch?: string };
  lastVerifiedDate?: string;
  programExpenseRatio?: number;
  fundsRaisedUsd?: number;
  donateUrl: string;
  websiteUrl: string;
  contactEmail?: string;
  logoUrl?: string;
  featured?: boolean;
  mdiTransparency: number;
  mdiEfficiency: number;
  mdiCostPerOutcome: number;
  mdiUrgency: number;
  mdiDirectness: number;
  mdiScore: number;
  [key: string]: unknown; // per-locale fields (tagline_en, description_uk, …)
}

export interface Category {
  _id: string;
  slug: string;
  icon: string;
  order: number;
  [key: string]: unknown;
}

export interface ImpactUnit {
  _id: string;
  orgSlug: string;
  amountUsd: number;
  order: number;
  [key: string]: unknown;
}

function safeParse<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== "string" || !raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function normalizeOrg(item: Record<string, unknown>): Org {
  const { socialLinksJson, auditsJson, ratingsJson, ...rest } = item;
  return {
    ...(rest as unknown as Org),
    socialLinks: safeParse(socialLinksJson, {}),
    audits: safeParse(auditsJson, []),
    ratings: safeParse(ratingsJson, {}),
    categorySlugs: (rest.categorySlugs as string[]) ?? [],
    taxDeductibility: (rest.taxDeductibility as string[]) ?? [],
  };
}

export interface SiteData {
  orgs: Org[];
  categories: Category[];
  units: ImpactUnit[];
}

// Module-scope memo — coalesces repeated SSR reads within a server instance.
let cache: { data: SiteData; at: number } | null = null;
const TTL_MS = 60_000;

export async function loadSiteData(): Promise<SiteData> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.data;
  const [orgsRes, catsRes, unitsRes] = await Promise.all([
    items.query("organizations").eq("active", true).descending("mdiScore").limit(100).find(),
    items.query("categories").ascending("order").limit(50).find(),
    items.query("impactUnits").ascending("order").limit(500).find(),
  ]);
  const data: SiteData = {
    orgs: (orgsRes.items as Record<string, unknown>[]).map(normalizeOrg),
    categories: catsRes.items as unknown as Category[],
    units: unitsRes.items as unknown as ImpactUnit[],
  };
  cache = { data, at: Date.now() };
  return data;
}

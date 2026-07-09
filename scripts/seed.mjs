#!/usr/bin/env node
/**
 * Idempotent CMS seeder for "Take my money!".
 *
 * - Mints a site-scoped REST token via the Wix CLI (in-process only, never written to disk).
 * - Creates the three collections if missing (public-read, admin-write).
 * - Upserts seed items keyed by `slug` (orgs/categories) or `key` (impact units):
 *   inserts new rows, PUTs changed rows in full, leaves identical rows alone.
 * - Computes `mdiScore` from sub-scores via src/lib/mdi.ts — never hand-written.
 * - Verifies persisted counts at the end.
 *
 * Run: node scripts/seed.mjs
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { computeMdi } from "../src/lib/mdi.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const readJson = (p) => JSON.parse(readFileSync(join(root, p), "utf8"));

const { siteId } = JSON.parse(readFileSync(join(root, "wix.config.json"), "utf8"));
if (!siteId) throw new Error("siteId missing from wix.config.json");

console.log(`Minting site token for ${siteId}…`);
const token = execFileSync("npx", ["-y", "@wix/cli@latest", "token", "--site", siteId], {
  encoding: "utf8",
}).trim().split("\n").pop().trim();
if (!token || token.length < 20) throw new Error("Token mint failed");

const API = "https://www.wixapis.com/wix-data/v2";
const HEADERS = {
  Authorization: `Bearer ${token}`,
  "wix-site-id": siteId,
  "Content-Type": "application/json",
};

async function call(method, path, body, { retryOnce = true } = {}) {
  const res = await fetch(`${API}${path}`, {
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
    // Fresh-site provisioning race (403 / WDE0117 / 5xx) self-heals — retry once, never loop.
    const transient = res.status === 403 || res.status >= 500 || text.includes("WDE0117");
    if (retryOnce && transient) {
      console.log(`  transient ${res.status} on ${path} — retrying once in 4s…`);
      await new Promise((r) => setTimeout(r, 4000));
      return call(method, path, body, { retryOnce: false });
    }
    const err = new Error(`${method} ${path} → ${res.status}: ${text.slice(0, 500)}`);
    err.status = res.status;
    err.body = text;
    throw err;
  }
  return json;
}

// ── Collection definitions ───────────────────────────────────────────────────
const TEXT = (key, displayName) => ({ key, displayName, type: "TEXT" });
const NUM = (key, displayName) => ({ key, displayName, type: "NUMBER" });
const BOOL = (key, displayName) => ({ key, displayName, type: "BOOLEAN" });
const TAGS = (key, displayName) => ({ key, displayName, type: "ARRAY_STRING" });
const URLF = (key, displayName) => ({ key, displayName, type: "URL" });

const perLocale = (base, label) => [
  TEXT(`${base}_en`, `${label} (EN)`),
  TEXT(`${base}_uk`, `${label} (UK)`),
  TEXT(`${base}_he`, `${label} (HE)`),
];

const COLLECTIONS = [
  {
    id: "organizations",
    displayName: "Organizations",
    fields: [
      TEXT("slug", "Slug"),
      TEXT("name", "Name"),
      ...perLocale("tagline", "Tagline"),
      ...perLocale("description", "Description"),
      URLF("donateUrl", "Donate URL"),
      URLF("websiteUrl", "Website URL"),
      TEXT("contactEmail", "Contact email"),
      TEXT("socialLinksJson", "Social links (JSON)"),
      TEXT("country", "Country (ISO)"),
      NUM("lat", "Latitude"),
      NUM("lng", "Longitude"),
      TAGS("categorySlugs", "Category slugs"),
      TEXT("orgSize", "Org size"),
      NUM("foundedYear", "Founded year"),
      TAGS("taxDeductibility", "Tax-deductible regions"),
      TEXT("auditsJson", "Audits (JSON)"),
      TEXT("ratingsJson", "Ratings (JSON)"),
      TEXT("lastVerifiedDate", "Last verified (YYYY-MM-DD)"),
      NUM("programExpenseRatio", "Program expense ratio"),
      NUM("fundsRaisedUsd", "Funds raised (USD)"),
      NUM("mdiTransparency", "MDI: Transparency"),
      NUM("mdiEfficiency", "MDI: Efficiency"),
      NUM("mdiCostPerOutcome", "MDI: Cost per outcome"),
      NUM("mdiUrgency", "MDI: Urgency"),
      NUM("mdiDirectness", "MDI: Directness"),
      NUM("mdiScore", "MDI score (computed)"),
      ...perLocale("mdiNotes", "MDI notes"),
      TEXT("logoUrl", "Logo URL"),
      BOOL("featured", "Featured"),
      BOOL("active", "Active"),
    ],
  },
  {
    id: "categories",
    displayName: "Categories",
    fields: [TEXT("slug", "Slug"), ...perLocale("label", "Label"), TEXT("icon", "Icon"), NUM("order", "Order")],
  },
  {
    id: "impactUnits",
    displayName: "Impact Units",
    fields: [
      TEXT("key", "Key (orgSlug#order)"),
      TEXT("orgSlug", "Org slug"),
      NUM("amountUsd", "Amount (USD)"),
      ...perLocale("label", "Label"),
      NUM("order", "Order"),
    ],
  },
];

async function ensureCollection(def) {
  try {
    await call("POST", "/collections", {
      collection: {
        id: def.id,
        displayName: def.displayName,
        fields: def.fields,
        permissions: { insert: "ADMIN", update: "ADMIN", remove: "ADMIN", read: "ANYONE" },
      },
    });
    console.log(`✓ collection created: ${def.id}`);
  } catch (e) {
    if (e.status === 409 || /already exists|WDE0104|ALREADY_EXISTS/i.test(e.body ?? "")) {
      console.log(`• collection exists: ${def.id}`);
    } else {
      throw e;
    }
  }
}

async function queryAll(collectionId) {
  const out = [];
  let paging = { limit: 100, offset: 0 };
  for (;;) {
    const res = await call("POST", "/items/query", {
      dataCollectionId: collectionId,
      query: { paging },
    });
    const items = res.dataItems ?? res.items ?? [];
    out.push(...items);
    if (items.length < paging.limit) break;
    paging = { ...paging, offset: paging.offset + paging.limit };
  }
  return out;
}

function shallowEqual(a, b, keys) {
  return keys.every((k) => JSON.stringify(a[k] ?? null) === JSON.stringify(b[k] ?? null));
}

async function upsert(collectionId, rows, keyField) {
  const existing = await queryAll(collectionId);
  const byKey = new Map(existing.map((it) => [it.data?.[keyField], it]));
  const toInsert = [];
  let updated = 0,
    unchanged = 0;

  for (const row of rows) {
    const found = byKey.get(row[keyField]);
    if (!found) {
      toInsert.push({ data: row });
    } else if (!shallowEqual(found.data, row, Object.keys(row))) {
      await call("PUT", `/items/${found.data._id}`, {
        dataCollectionId: collectionId,
        dataItem: { data: { ...found.data, ...row } },
      });
      updated++;
    } else {
      unchanged++;
    }
  }

  if (toInsert.length) {
    const res = await call("POST", "/bulk/items/insert", {
      dataCollectionId: collectionId,
      dataItems: toInsert,
      returnEntity: false,
    });
    const failures = res.bulkActionMetadata?.totalFailures ?? 0;
    if (failures > 0) throw new Error(`${collectionId}: ${failures} bulk-insert failures`);
  }
  console.log(`✓ ${collectionId}: +${toInsert.length} inserted, ~${updated} updated, =${unchanged} unchanged`);
}

// ── Build rows from seed files ───────────────────────────────────────────────
const today = new Date().toISOString().slice(0, 10);

const orgRows = readJson("src/data/seed/organizations.json").map((o) => {
  const { total } = computeMdi({
    transparency: o.mdiTransparency,
    efficiency: o.mdiEfficiency,
    costPerOutcome: o.mdiCostPerOutcome,
    urgency: o.mdiUrgency,
    directness: o.mdiDirectness,
  });
  const { socialLinks, audits, ratings, fundsRaisedUsd, ...rest } = o;
  return {
    ...rest,
    socialLinksJson: JSON.stringify(socialLinks ?? {}),
    auditsJson: JSON.stringify(audits ?? []),
    ratingsJson: JSON.stringify(ratings ?? {}),
    ...(fundsRaisedUsd != null ? { fundsRaisedUsd } : {}),
    mdiScore: total,
    lastVerifiedDate: today,
  };
});

const categoryRows = readJson("src/data/seed/categories.json");
const unitRows = readJson("src/data/seed/impact-units.json").map((u) => ({
  ...u,
  key: `${u.orgSlug}#${u.order}`,
}));

// ── Run ──────────────────────────────────────────────────────────────────────
for (const def of COLLECTIONS) await ensureCollection(def);
await upsert("organizations", orgRows, "slug");
await upsert("categories", categoryRows, "slug");
await upsert("impactUnits", unitRows, "key");

// ── Verify ───────────────────────────────────────────────────────────────────
let failed = false;
for (const [id, expected] of [
  ["organizations", orgRows.length],
  ["categories", categoryRows.length],
  ["impactUnits", unitRows.length],
]) {
  const items = await queryAll(id);
  const ok = items.length === expected;
  if (!ok) failed = true;
  console.log(`${ok ? "✓" : "✗"} verify ${id}: ${items.length}/${expected} items`);
}
const sample = (await queryAll("organizations")).find((i) => i.data?.slug === "come-back-alive");
const expectedScore = orgRows.find((r) => r.slug === "come-back-alive").mdiScore;
if (sample?.data?.mdiScore !== expectedScore) {
  failed = true;
  console.log(`✗ verify mdiScore: got ${sample?.data?.mdiScore}, expected ${expectedScore}`);
} else {
  console.log(`✓ verify mdiScore (come-back-alive) = ${expectedScore}`);
}
if (failed) process.exit(1);
console.log("Seed complete.");

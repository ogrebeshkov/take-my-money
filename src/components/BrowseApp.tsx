import { useEffect, useMemo, useState } from "react";
import { t, tPlural, type Locale } from "../i18n";
import { localized } from "../lib/i18n-content";
import { countryName } from "../data/countries";
import { mdiTier } from "../lib/mdi";
import type { Org, Category, SiteData } from "../lib/orgs";

interface Props {
  locale: Locale;
  /** Server-loaded data — makes the initial org list part of the SSR HTML. */
  initialData?: SiteData;
}

interface Filters {
  country: string;
  cat: string;
  mdi: number;
  size: string;
  tax: string;
  q: string;
  sort: "mdi" | "name";
}

const DEFAULTS: Filters = { country: "", cat: "", mdi: 0, size: "", tax: "", q: "", sort: "mdi" };

function readFilters(): Filters {
  const p = new URLSearchParams(window.location.search);
  return {
    country: p.get("country") ?? "",
    cat: p.get("cat") ?? "",
    mdi: Number(p.get("mdi")) || 0,
    size: p.get("size") ?? "",
    tax: p.get("tax") ?? "",
    q: p.get("q") ?? "",
    sort: p.get("sort") === "name" ? "name" : "mdi",
  };
}

function writeFilters(f: Filters) {
  const p = new URLSearchParams();
  if (f.country) p.set("country", f.country);
  if (f.cat) p.set("cat", f.cat);
  if (f.mdi > 0) p.set("mdi", String(f.mdi));
  if (f.size) p.set("size", f.size);
  if (f.tax) p.set("tax", f.tax);
  if (f.q) p.set("q", f.q);
  if (f.sort !== "mdi") p.set("sort", f.sort);
  const qs = p.toString();
  history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
}

const tierColor: Record<string, string> = {
  exceptional: "var(--color-mdi-exceptional)",
  strong: "var(--color-mdi-strong)",
  good: "var(--color-mdi-good)",
  fair: "var(--color-mdi-fair)",
};

export default function BrowseApp({ locale, initialData }: Props) {
  const [data, setData] = useState<SiteData | null>(initialData ?? null);
  const [error, setError] = useState(false);
  const [filters, setFilters] = useState<Filters>(DEFAULTS);
  const [compare, setCompare] = useState<string[]>([]);

  useEffect(() => {
    setFilters(readFilters());
    if (initialData) return;
    fetch("/api/orgs")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setData)
      .catch(() => setError(true));
  }, []);

  useEffect(() => {
    if (data) writeFilters(filters);
  }, [filters, data]);

  const set = <K extends keyof Filters>(key: K, value: Filters[K]) =>
    setFilters((f) => ({ ...f, [key]: value }));

  const filtered = useMemo(() => {
    if (!data) return [];
    const q = filters.q.trim().toLowerCase();
    const rows = data.orgs.filter((o) => {
      if (filters.country && o.country !== filters.country) return false;
      if (filters.cat && !o.categorySlugs.includes(filters.cat)) return false;
      if (filters.mdi > 0 && o.mdiScore < filters.mdi) return false;
      if (filters.size && o.orgSize !== filters.size) return false;
      if (filters.tax && !o.taxDeductibility.includes(filters.tax)) return false;
      if (q) {
        const hay = [o.name, localized(o, "tagline", locale), localized(o, "description", locale)]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return filters.sort === "name"
      ? [...rows].sort((a, b) => a.name.localeCompare(b.name, locale))
      : [...rows].sort((a, b) => b.mdiScore - a.mdiScore);
  }, [data, filters, locale]);

  const toggleCompare = (slug: string) =>
    setCompare((c) =>
      c.includes(slug) ? c.filter((s) => s !== slug) : c.length >= 3 ? c : [...c, slug],
    );

  const countries = useMemo(
    () => [...new Set((data?.orgs ?? []).map((o) => o.country))].sort(),
    [data],
  );
  const taxRegions = useMemo(
    () => [...new Set((data?.orgs ?? []).flatMap((o) => o.taxDeductibility))].sort(),
    [data],
  );

  if (error)
    return <p className="text-white/60 py-12 text-center">{t(locale, "browse.empty")}</p>;
  if (!data)
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 py-4" aria-busy="true">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="surface h-48 animate-pulse" />
        ))}
      </div>
    );

  const selectCls =
    "bg-night-800 border border-white/10 rounded-xl px-3 py-2 text-sm text-white/90 focus:border-ember-400 w-full";

  return (
    <div className="space-y-6">
      {/* Filter bar */}
      <div className="surface p-4 sm:p-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <input
          type="search"
          value={filters.q}
          onChange={(e) => set("q", e.target.value)}
          placeholder={t(locale, "browse.search")}
          aria-label={t(locale, "browse.search")}
          className={`${selectCls} lg:col-span-2`}
        />
        <select
          value={filters.country}
          onChange={(e) => set("country", e.target.value)}
          aria-label={t(locale, "browse.filter.country")}
          className={selectCls}
        >
          <option value="">
            {t(locale, "browse.filter.country")}: {t(locale, "browse.filter.all")}
          </option>
          {countries.map((c) => (
            <option key={c} value={c}>
              {countryName(c, locale)}
            </option>
          ))}
        </select>
        <select
          value={filters.cat}
          onChange={(e) => set("cat", e.target.value)}
          aria-label={t(locale, "browse.filter.category")}
          className={selectCls}
        >
          <option value="">
            {t(locale, "browse.filter.category")}: {t(locale, "browse.filter.all")}
          </option>
          {data.categories.map((c: Category) => (
            <option key={c.slug} value={c.slug}>
              {c.icon} {localized(c, "label", locale)}
            </option>
          ))}
        </select>
        <select
          value={filters.size}
          onChange={(e) => set("size", e.target.value)}
          aria-label={t(locale, "browse.filter.size")}
          className={selectCls}
        >
          <option value="">
            {t(locale, "browse.filter.size")}: {t(locale, "browse.filter.all")}
          </option>
          {["grassroots", "small", "medium", "large"].map((s) => (
            <option key={s} value={s}>
              {t(locale, `org.size.${s}`)}
            </option>
          ))}
        </select>
        <select
          value={filters.tax}
          onChange={(e) => set("tax", e.target.value)}
          aria-label={t(locale, "browse.filter.tax")}
          className={selectCls}
        >
          <option value="">
            {t(locale, "browse.filter.tax")}: {t(locale, "browse.filter.all")}
          </option>
          {taxRegions.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>

        <div className="lg:col-span-3 flex items-center gap-3">
          <label htmlFor="mdi-range" className="text-sm text-white/60 whitespace-nowrap">
            {t(locale, "browse.filter.mdi")}: <strong className="text-ember-300">{filters.mdi || "—"}</strong>
          </label>
          <input
            id="mdi-range"
            type="range"
            min="0"
            max="95"
            step="5"
            value={filters.mdi}
            onChange={(e) => set("mdi", Number(e.target.value))}
            className="flex-1"
          />
        </div>
        <div className="lg:col-span-2">
          <select
            value={filters.sort}
            onChange={(e) => set("sort", e.target.value as Filters["sort"])}
            aria-label="Sort"
            className={selectCls}
          >
            <option value="mdi">{t(locale, "browse.sort.mdi")}</option>
            <option value="name">{t(locale, "browse.sort.name")}</option>
          </select>
        </div>
        <button
          type="button"
          onClick={() => setFilters(DEFAULTS)}
          className="text-sm text-white/50 hover:text-white underline text-start"
        >
          {t(locale, "browse.filter.clear")}
        </button>
      </div>

      <p className="text-sm text-white/50" aria-live="polite">
        {tPlural(locale, "browse.results", filtered.length)}
      </p>

      {/* Cards */}
      {filtered.length === 0 ? (
        <p className="text-white/60 py-12 text-center">{t(locale, "browse.empty")}</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((org) => (
            <OrgCard
              key={org.slug}
              org={org}
              locale={locale}
              categories={data.categories}
              inCompare={compare.includes(org.slug)}
              compareFull={compare.length >= 3}
              onToggleCompare={() => toggleCompare(org.slug)}
            />
          ))}
        </ul>
      )}

      {/* Compare tray */}
      {compare.length >= 2 && (
        <div className="fixed bottom-4 inset-x-0 z-50 flex justify-center px-4">
          <a
            href={`/${locale}/compare?orgs=${compare.join(",")}`}
            className="rounded-full bg-gradient-to-r from-ember-400 to-coral-400 text-night-950 font-bold px-6 py-3 shadow-xl shadow-ember-500/30 hover:scale-105 transition-transform"
          >
            ⚖️ {t(locale, "compare.cta", { count: compare.length })}
          </a>
        </div>
      )}
    </div>
  );
}

function OrgCard({
  org,
  locale,
  categories,
  inCompare,
  compareFull,
  onToggleCompare,
}: {
  org: Org;
  locale: Locale;
  categories: Category[];
  inCompare: boolean;
  compareFull: boolean;
  onToggleCompare: () => void;
}) {
  const tier = mdiTier(org.mdiScore);
  const initials = org.name
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  const hue = [...org.name].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 360, 7);
  const catOf = (slug: string) => categories.find((c) => c.slug === slug);

  return (
    <li className="surface surface-hover p-5 flex flex-col gap-3 relative">
      <div className="flex items-start justify-between gap-3">
        <div
          className="rounded-2xl grid place-items-center font-bold text-white/90 size-12 text-base shrink-0"
          aria-hidden="true"
          style={{ background: `linear-gradient(135deg,hsl(${hue} 60% 38%),hsl(${(hue + 40) % 360} 65% 28%))` }}
        >
          {initials}
        </div>
        <span
          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold bg-white/5 border border-white/10"
          style={{ color: tierColor[tier] }}
          aria-label={t(locale, "a11y.mdiScore", { score: org.mdiScore })}
        >
          <span aria-hidden="true" className="size-2 rounded-full" style={{ background: tierColor[tier] }} />
          {org.mdiScore}
        </span>
      </div>

      <div>
        <a href={`/${locale}/orgs/${org.slug}`} className="font-bold text-lg hover:text-ember-300 transition-colors">
          <span className="absolute inset-0" aria-hidden="true" />
          {org.name}
        </a>
        <p className="text-xs text-white/50 mt-0.5">{countryName(org.country, locale)}</p>
      </div>

      <p className="text-sm text-white/70 line-clamp-3 flex-1">{localized(org, "tagline", locale)}</p>

      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {org.categorySlugs.slice(0, 3).map((slug) => {
            const cat = catOf(slug);
            return (
              <span key={slug} className="text-[11px] rounded-full bg-white/5 border border-white/10 px-2 py-0.5 text-white/60">
                {cat ? `${cat.icon} ${localized(cat, "label", locale)}` : slug}
              </span>
            );
          })}
        </div>
        <button
          type="button"
          onClick={onToggleCompare}
          disabled={!inCompare && compareFull}
          title={!inCompare && compareFull ? t(locale, "compare.limit") : undefined}
          className={`relative z-10 text-xs rounded-full px-3 py-1.5 border transition-colors ${
            inCompare
              ? "bg-ember-500/20 border-ember-400/50 text-ember-300 font-semibold"
              : "border-white/15 text-white/60 hover:text-white disabled:opacity-40"
          }`}
        >
          {inCompare ? t(locale, "compare.added") : `⚖️ ${t(locale, "compare.add")}`}
        </button>
      </div>
    </li>
  );
}

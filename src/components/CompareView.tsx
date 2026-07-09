import { useEffect, useState } from "react";
import { t, type Locale } from "../i18n";
import { localized } from "../lib/i18n-content";
import { countryName } from "../data/countries";
import { computeMdi, MDI_WEIGHTS, type MdiCriterion } from "../lib/mdi";
import type { Org, SiteData } from "../lib/orgs";

interface Props {
  locale: Locale;
}

export default function CompareView({ locale }: Props) {
  const [orgs, setOrgs] = useState<Org[] | null>(null);
  const [empty, setEmpty] = useState(false);

  useEffect(() => {
    const slugs = (new URLSearchParams(window.location.search).get("orgs") ?? "")
      .split(",")
      .filter(Boolean)
      .slice(0, 3);
    if (slugs.length < 2) {
      setEmpty(true);
      return;
    }
    fetch("/api/orgs")
      .then((r) => r.json())
      .then((data: SiteData) => {
        const picked = slugs
          .map((s) => data.orgs.find((o) => o.slug === s))
          .filter((o): o is Org => !!o);
        if (picked.length < 2) setEmpty(true);
        else setOrgs(picked);
      })
      .catch(() => setEmpty(true));
  }, []);

  if (empty)
    return (
      <div className="text-center py-16 space-y-4">
        <p className="text-white/60">{t(locale, "compare.empty")}</p>
        <a href={`/${locale}/orgs`} className="inline-block text-ember-300 underline">
          {t(locale, "nav.browse")}
        </a>
      </div>
    );
  if (!orgs) return <div className="surface h-96 animate-pulse" aria-busy="true" />;

  const criteria = Object.keys(MDI_WEIGHTS) as MdiCriterion[];
  const pct = (o: Org) => (o.programExpenseRatio ? `${Math.round(o.programExpenseRatio * 100)}%` : "—");
  const breakdownOf = (o: Org) =>
    computeMdi({
      transparency: o.mdiTransparency,
      efficiency: o.mdiEfficiency,
      costPerOutcome: o.mdiCostPerOutcome,
      urgency: o.mdiUrgency,
      directness: o.mdiDirectness,
    });

  return (
    <div className="overflow-x-auto">
      <div
        className="grid gap-4 min-w-[640px]"
        style={{ gridTemplateColumns: `minmax(120px,1fr) repeat(${orgs.length}, minmax(180px,2fr))` }}
      >
        {/* Header row */}
        <div />
        {orgs.map((o) => (
          <div key={o.slug} className="surface p-4 text-center space-y-2">
            <a href={`/${locale}/orgs/${o.slug}`} className="font-bold hover:text-ember-300">
              {o.name}
            </a>
            <p className="text-xs text-white/50">{countryName(o.country, locale)}</p>
            <p className="text-4xl font-extrabold text-ember-300">{o.mdiScore}</p>
            <p className="text-[10px] uppercase tracking-wider text-white/40">{t(locale, "mdi.short")}</p>
          </div>
        ))}

        {/* Criterion rows */}
        {criteria.map((c) => (
          <CompareRow key={c} label={t(locale, `mdi.${c}`)}>
            {orgs.map((o) => {
              const b = breakdownOf(o).breakdown.find((x) => x.criterion === c)!;
              return (
                <div key={o.slug} className="px-4 py-3">
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-white/70 tabular-nums">{b.score}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/8">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-ember-500 to-ember-300"
                      style={{ width: `${b.score}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </CompareRow>
        ))}

        <CompareRow label={t(locale, "org.programExpense")}>
          {orgs.map((o) => (
            <div key={o.slug} className="px-4 py-3 text-mint-400 font-bold">
              {pct(o)}
            </div>
          ))}
        </CompareRow>

        <CompareRow label={t(locale, "org.tax")}>
          {orgs.map((o) => (
            <div key={o.slug} className="px-4 py-3 text-sm text-white/70">
              {o.taxDeductibility.join(", ") || "—"}
            </div>
          ))}
        </CompareRow>

        <CompareRow label={t(locale, "browse.filter.size")}>
          {orgs.map((o) => (
            <div key={o.slug} className="px-4 py-3 text-sm text-white/70">
              {t(locale, `org.size.${o.orgSize}`)}
            </div>
          ))}
        </CompareRow>

        {/* Donate row */}
        <div />
        {orgs.map((o) => (
          <div key={o.slug} className="px-2 py-2">
            <a
              href={o.donateUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="block text-center rounded-xl px-4 py-2.5 font-bold text-sm text-night-950 bg-gradient-to-r from-ember-400 to-coral-400 hover:scale-[1.02] transition-transform"
            >
              💛 {t(locale, "org.donate")} ↗
            </a>
          </div>
        ))}
      </div>
      <p className="text-xs text-white/40 mt-6 text-center">{t(locale, "footer.disclaimer")}</p>
    </div>
  );
}

function CompareRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      <div className="flex items-center text-sm text-white/60 font-medium">{label}</div>
      {children}
    </>
  );
}

import { useState } from "react";
import { t, type Locale } from "../i18n";
import { localized } from "../lib/i18n-content";
import type { ImpactUnit } from "../lib/orgs";

interface Props {
  units: ImpactUnit[];
  locale: Locale;
}

const PRESETS = [5, 10, 25, 50, 100, 250, 500, 1000];

export default function ImpactCalculator({ units, locale }: Props) {
  const [amount, setAmount] = useState(50);
  const money = new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });
  const num = new Intl.NumberFormat(locale);

  if (!units.length) return null;

  const rows = units
    .map((u) => ({ unit: u, qty: Math.floor(amount / u.amountUsd) }))
    .filter((r) => r.qty >= 1);

  return (
    <section className="surface p-6 space-y-5" aria-labelledby="calc-heading">
      <div>
        <h2 id="calc-heading" className="text-lg font-bold">
          🧮 {t(locale, "calc.title")}
        </h2>
        <p className="text-xs text-white/50 mt-1">{t(locale, "calc.subtitle")}</p>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label={t(locale, "calc.amount")}>
        {PRESETS.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setAmount(p)}
            aria-pressed={amount === p}
            className={`rounded-full px-3.5 py-1.5 text-sm border transition-colors ${
              amount === p
                ? "bg-ember-500 text-night-950 border-ember-500 font-bold"
                : "border-white/15 text-white/70 hover:border-ember-400/60"
            }`}
          >
            {money.format(p)}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-4">
        <input
          type="range"
          min="1"
          max="1000"
          value={amount}
          onChange={(e) => setAmount(Number(e.target.value))}
          aria-label={t(locale, "calc.amount")}
          className="flex-1"
        />
        <output className="text-2xl font-extrabold text-ember-300 min-w-20 text-end tabular-nums">
          {money.format(amount)}
        </output>
      </div>

      <div aria-live="polite">
        <h3 className="text-sm text-white/60 mb-2">{t(locale, "calc.buys", { amount: money.format(amount) })}</h3>
        {rows.length === 0 ? (
          <p className="text-sm text-white/40">—</p>
        ) : (
          <ul className="space-y-1.5">
            {rows.map(({ unit, qty }) => (
              <li key={unit._id} className="flex items-baseline gap-2.5 text-[15px]">
                <span className="font-extrabold text-mint-400 tabular-nums shrink-0">{num.format(qty)} ×</span>
                <span className="text-white/85">{localized(unit, "label", locale)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <p className="text-xs text-white/35">{t(locale, "calc.disclaimer")}</p>
    </section>
  );
}

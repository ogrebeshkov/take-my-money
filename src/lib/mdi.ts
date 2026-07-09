/**
 * Make a Difference Index (MDI) — single source of truth.
 * Used by the seed script (writes the stored total) and by the UI
 * (recomputes the breakdown from sub-scores for display).
 *
 * MDI = 0.25·Transparency + 0.25·Efficiency + 0.20·CostPerOutcome
 *     + 0.15·Urgency + 0.15·Directness          (each sub-score 0–100)
 */

export const MDI_WEIGHTS = {
  transparency: 0.25,
  efficiency: 0.25,
  costPerOutcome: 0.2,
  urgency: 0.15,
  directness: 0.15,
} as const;

export type MdiCriterion = keyof typeof MDI_WEIGHTS;

export interface MdiSubscores {
  transparency: number;
  efficiency: number;
  costPerOutcome: number;
  urgency: number;
  directness: number;
}

export interface MdiResult {
  total: number;
  breakdown: { criterion: MdiCriterion; score: number; weight: number; weighted: number }[];
}

const clamp = (n: number) => Math.max(0, Math.min(100, n));

export function computeMdi(subscores: MdiSubscores): MdiResult {
  const breakdown = (Object.keys(MDI_WEIGHTS) as MdiCriterion[]).map((criterion) => {
    const score = clamp(subscores[criterion] ?? 0);
    const weight = MDI_WEIGHTS[criterion];
    return { criterion, score, weight, weighted: score * weight };
  });
  const total = Math.round(breakdown.reduce((sum, b) => sum + b.weighted, 0));
  return { total, breakdown };
}

/** Color ramp for score badges — returns a CSS custom-property-friendly hue stop. */
export function mdiTier(total: number): "exceptional" | "strong" | "good" | "fair" {
  if (total >= 90) return "exceptional";
  if (total >= 80) return "strong";
  if (total >= 65) return "good";
  return "fair";
}

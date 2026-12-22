import { CONFIG, CROP_TAGS, DEFAULT_PERISHABILITY, PERISHABILITY_WEIGHT } from './config';

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const usable = (n) => typeof n === 'number' && Number.isFinite(n);

/** "Big Onion" -> "big-onion", "Soya Bean" -> "soya-bean". */
export const cropSlug = (name) =>
  String(name ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/** Gap % = (current - baseline) / baseline x 100. Null without a usable baseline. */
export function gapPercent(current, baseline) {
  if (!usable(baseline) || baseline <= 0 || !usable(current)) return null;
  return ((current - baseline) / baseline) * 100;
}

export function levelFor(score) {
  if (score === null || score === undefined) return 'none';
  if (score >= CONFIG.levels.highFrom) return 'high';
  if (score >= CONFIG.levels.mediumFrom) return 'medium';
  return 'low';
}

/**
 * Planting glut risk, 0-100: only over-planting counts; perishability and district concentration amplify it.
 * `targetHa` is whatever baseline is available (a DOA target, or an average of recent seasons: label it honestly).
 * @param {{ targetHa: number|null|undefined, currentHa: number, nationalCurrentHa: number, perishability: 'perishable'|'moderate'|'storable' }} input
 * @returns {{ score: number|null, level: 'none'|'low'|'medium'|'high', gapPct: number|null, parts: object|null }}
 */
export function glutRisk({ targetHa, currentHa, nationalCurrentHa, perishability }) {
  const gapPct = gapPercent(currentHa, targetHa);
  if (gapPct === null) return { score: null, level: 'none', gapPct: null, parts: null };

  const gapScore = clamp(gapPct / CONFIG.gapSaturationPct, 0, 1);
  const perishabilityWeight = PERISHABILITY_WEIGHT[perishability];
  const share = usable(nationalCurrentHa) && nationalCurrentHa > 0 ? clamp(currentHa / nationalCurrentHa, 0, 1) : 0;
  const concentrationScore = clamp(share / CONFIG.concentrationSaturationShare, 0, 1);

  const modifier = CONFIG.weights.perishability * perishabilityWeight + CONFIG.weights.concentration * concentrationScore;
  const score = 100 * gapScore * modifier;
  return {
    score,
    level: levelFor(score),
    gapPct,
    parts: { gapScore, perishabilityWeight, concentrationShare: share, concentrationScore },
  };
}

/** Shortage opportunity, 0-100: how far below baseline a crop is. A production gap, not proven demand. */
export function shortageOpportunity(gapPct) {
  if (gapPct === null || gapPct === undefined) return null;
  return 100 * clamp(-gapPct / CONFIG.gapSaturationPct, 0, 1);
}

/** Look up a crop's tag by its DOA name; says what the tag assumes, and whether it was a default guess. */
export function perishabilityFor(cropName) {
  const tag = CROP_TAGS[cropSlug(cropName)];
  if (!tag) {
    return { perishability: DEFAULT_PERISHABILITY, form: 'unknown crop: default tag assumed', assumed: true, needsReview: true };
  }
  return { perishability: tag.perishability, form: tag.form, assumed: false, needsReview: tag.needsReview ?? false };
}

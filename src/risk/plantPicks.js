import { shortageOpportunity } from './glutRisk';

const KEEPS = { storable: 0, moderate: 1, perishable: 2 };

/**
 * Crops planted below their baseline (DOA target, or last season), biggest gap first; on a tie the one that keeps
 * longer wins. A production gap only: it is not proof of demand, and says nothing about soil or water.
 */
export function plantPicks(options, limit = 5) {
  return options
    .filter((o) => o.hasSeason && o.risk.gapPct !== null && o.risk.gapPct < 0)
    .sort((a, b) =>
      shortageOpportunity(b.risk.gapPct) - shortageOpportunity(a.risk.gapPct)
      || KEEPS[a.tag.perishability] - KEEPS[b.tag.perishability]
      || a.risk.gapPct - b.risk.gapPct)
    .slice(0, limit);
}

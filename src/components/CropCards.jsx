import KPICard from './KPICard';
import { fmtInt } from '../api/derive';
import { useI18n } from '../i18n';

const icon = (d) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
    <path d={d} />
  </svg>
);
const ICONS = {
  area: icon('M3 7l9-4 9 4-9 4-9-4zM3 12l9 4 9-4M3 17l9 4 9-4'),
  crop: icon('M6 18C6 10.5 11 6 18 6c0 7.5-5 12-12 12zM6 18l7-7'),
  season: icon('M12 3v2M12 19v2M5 12H3M21 12h-2M6.3 6.3L7.8 7.8M16.2 16.2l1.5 1.5M6.3 17.7l1.5-1.5M16.2 7.8l1.5-1.5M12 8a4 4 0 100 8 4 4 0 000-8z'),
};

const signed = (n) => `${n >= 0 ? '+' : ''}${n.toFixed(1)}%`;
const join = (...parts) => parts.filter(Boolean).join(' · ');

/**
 * The three top cards. `cards` comes from `deriveCards`: season figures while the data season is shown, yearly
 * Maha + Yala totals for any other year or for crops without season figures.
 */
export default function CropCards({ cards, option, yearLabel, prevLabel, season, baselineLabel, loading, image }) {
  const { t, crop: tc, season: tSeason, stage: tStage } = useI18n();
  const seasonName = (season?.name ?? '').replace(/Maha|Yala/g, (w) => tSeason(w));
  const onSeason = cards?.basis === 'season';

  // Say so when a crop has no figures, instead of leaving a row of dashes.
  const missing = Boolean(cards) && !loading && !Number.isFinite(cards.ha);
  const areaSub = missing
    ? t('card.noData', { crop: tc(option.name), year: yearLabel })
    : !cards
    ? undefined
    : onSeason
      ? join(
          join(tc(option.name), seasonName),
          cards.targetHa != null && t('card.target', { ha: fmtInt(cards.targetHa) }),
          cards.baselineHa != null && t('card.lastSeason', { label: baselineLabel ?? '', ha: fmtInt(cards.baselineHa) }),
        )
      : join(
          tc(option.name),
          yearLabel,
          t('card.bothSeasons'),
          cards.changePct != null && prevLabel && t('card.vsYear', { pct: signed(cards.changePct), year: prevLabel }),
        );

  const seasonSub = !cards || missing
    ? undefined
    : onSeason
      ? join(
          season?.stage && tStage(season.stage),
          cards.pctOfTarget != null && t('card.pctTarget', { pct: cards.pctOfTarget.toFixed(1) }),
          cards.gapPct != null && t('card.vsBase', { pct: signed(cards.gapPct), label: baselineLabel ?? '' }),
        )
      : `${tSeason('Maha')} ${fmtInt(cards.maha)} · ${tSeason('Yala')} ${fmtInt(cards.yala)}`;

  return (
    <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <KPICard
        delay={0.05}
        icon={ICONS.area}
        label={t('kpi.totalArea')}
        numeric={cards?.ha}
        format={(n) => `${fmtInt(n)} ${t('unit.ha')}`}
        progress={cards?.progress}
        sub={areaSub}
      />
      <KPICard
        delay={0.12}
        accent="amber"
        icon={ICONS.crop}
        image={image}
        label={t('kpi.selectedCrop')}
        value={option ? tc(option.name) : undefined}
        sub={option ? join(tc(option.group), cards?.rank && t('card.rank', { n: cards.rank, total: cards.count })) : undefined}
      />
      <KPICard
        delay={0.19}
        accent="sky"
        icon={ICONS.season}
        label={t('kpi.seasonStatus')}
        value={onSeason ? seasonName : cards ? yearLabel : undefined}
        sub={seasonSub}
      />
    </section>
  );
}

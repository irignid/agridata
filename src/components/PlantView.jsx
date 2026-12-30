import Modal from './Modal';
import { RISK_STYLE } from './riskStyle';
import { plantPicks } from '../risk/plantPicks';
import { defaultEntry, findPrices } from '../api/prices';
import { useI18n } from '../i18n';

/** Short list of under-planted crops, each with its reasons. Tapping one opens it on the dashboard. */
export default function PlantView({ options, marketData, markets, baselineLabel, onPick, onClose }) {
  const { t, crop: tc } = useI18n();
  const picks = plantPicks(options);
  return (
    <Modal open wide onClose={onClose} title={t('plant.title')} closeLabel={t('panel.close')}>
      {picks.length === 0 ? (
        <p className="py-6 text-center text-sm text-emerald-100/60">{t('plant.none')}</p>
      ) : (
        <ol className="space-y-2">
          {picks.map((o, i) => {
            const price = defaultEntry(findPrices(o.name, marketData, markets))?.item;
            const change = price?.changePct;
            const base = o.kind === 'target' ? t('side.doaTarget') : baselineLabel || t('side.baseline');
            return (
              <li key={o.id}>
                <button type="button" onClick={() => onPick(o.id)} className="glass-tile w-full rounded-2xl p-3 text-left transition hover:bg-white/10">
                  <span className="flex items-center justify-between gap-2">
                    <span className="min-w-0 truncate text-sm font-semibold text-white">{i + 1}. {tc(o.name)}</span>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] uppercase ${RISK_STYLE[o.risk.level]}`}>{t('side.glut')}: {t(`risk.${o.risk.level}`)}</span>
                  </span>
                  <span className="mt-1 block text-xs text-emerald-200">{t('plant.below', { pct: Math.abs(o.risk.gapPct).toFixed(1), base })}</span>
                  <span className="block text-xs text-emerald-100/60">
                    {t(`perish.${o.tag.perishability}`)}
                    {price && ` · ${t('price.rs', { n: Math.round(price.price) })}/${price.unit}`}
                    {Number.isFinite(change) && ` ${change >= 0 ? '▲' : '▼'} ${Math.abs(change).toFixed(1)}%`}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      )}
      <p className="mt-3 text-[11px] leading-snug text-emerald-100/50">{t('plant.caveat')}</p>
    </Modal>
  );
}

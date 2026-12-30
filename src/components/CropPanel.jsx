import CropPicker from './CropPicker';
import HistoryChart from './HistoryChart';
import PriceCard from './PriceCard';
import { RISK_BAR, RISK_STYLE } from './riskStyle';
import { fmtInt } from '../api/derive';
import { useI18n } from '../i18n';

/** Left column: crop picker, this season's glut risk, and the multi-year history. */
export default function CropPanel({ option, options, onSelect, baselineLabel, history, price = null, onPlant, className = '' }) {
  const { t, crop: tc } = useI18n();
  if (!option) return <aside className={className} />;
  const { risk } = option;
  const scored = risk.score !== null;
  const isTarget = option.kind === 'target';
  const baseName = isTarget ? t('side.doaTarget') : baselineLabel || t('side.baseline');
  const gap = risk.gapPct;
  const pct = scored ? `${gap >= 0 ? '+' : ''}${gap.toFixed(1)}%` : '';
  const help = `${option.tag.form}. ${t('side.glutHelp')}`;

  return (
    <aside className={`space-y-4 p-3 text-xs text-emerald-100/70 ${className}`}>
      <CropPicker options={options} selected={option} onSelect={onSelect} />

      <button type="button" onClick={onPlant} className="w-full rounded-xl border border-emerald-300/30 bg-emerald-400/10 py-2 text-sm font-semibold text-emerald-200 transition hover:bg-emerald-400/20">
        {t('plant.title')}
      </button>

      {option.hasSeason ? (
        <div>
          <div className="grid grid-cols-2 gap-2">
            <div className="min-w-0">
              <p className="text-[11px] text-emerald-100/50">{t('side.planted')}</p>
              <p className="truncate text-sm font-semibold text-white">{fmtInt(option.currentHa)} {t('unit.ha')}</p>
            </div>
            <div className="min-w-0">
              <p className="truncate text-[11px] text-emerald-100/50" title={baseName}>{baseName}</p>
              <p className="truncate text-sm font-semibold text-white">{option.baselineHa == null ? '—' : `${fmtInt(option.baselineHa)} ${t('unit.ha')}`}</p>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between">
            <span title={help}>{t('side.glut')}</span>
            {scored ? (
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide ${RISK_STYLE[risk.level]}`}>
                {Math.round(risk.score)} · {t(`risk.${risk.level}`)}
              </span>
            ) : (
              <span className="text-emerald-100/50">{t('side.noBaseline')}</span>
            )}
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
            <div className={`h-full rounded-full ${RISK_BAR[risk.level]}`} style={{ width: `${scored ? Math.min(risk.score, 100) : 0}%` }} />
          </div>
          {scored && (
            <p className="mt-1.5 truncate text-[11px] text-emerald-100/60">
              {isTarget ? t('side.vsTarget', { pct }) : t('card.vsBase', { pct, label: baselineLabel || t('side.baseline') })}
            </p>
          )}
          <p className="truncate text-[10px] text-emerald-100/40" title={help}>
            {t(`perish.${option.tag.perishability}`)} · {isTarget ? t('side.doaTarget') : t('side.vsLast')} ⓘ
          </p>
        </div>
      ) : (
        <p className="text-[11px] leading-snug text-emerald-100/50">{t('side.noSeason')}</p>
      )}

      {price && <PriceCard {...price} />}

      <HistoryChart
        {...history}
        title={`${t('hist.title')} · ${tc(option.name)} · ${t('hist.national')}`}
      />
    </aside>
  );
}

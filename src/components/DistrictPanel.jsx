import { AnimatePresence, motion } from 'framer-motion';
import { formatAge } from '../api/cache';
import { fmtInt } from '../api/derive';
import { useI18n } from '../i18n';

function Stat({ label, value, unit }) {
  return (
    <div className="min-w-0 rounded-xl glass-tile p-3">
      <p className="truncate text-[11px] uppercase tracking-wide text-emerald-100/50" title={label}>{label}</p>
      <p className="mt-1 text-lg font-semibold text-white">
        {value}
        {unit && <span className="ml-1 text-xs font-normal text-emerald-100/50">{unit}</span>}
      </p>
    </div>
  );
}

export default function DistrictPanel({ detail, onClose, onWeather, source, fetchedAt, cropName = 'Paddy' }) {
  const { t, lang, crop, district, province } = useI18n();
  const age = formatAge(fetchedAt);
  const cropLabel = lang === 'en' ? crop(cropName).toLowerCase() : crop(cropName); // mid-sentence; Sinhala/Tamil have no case
  const shareWidth = detail && Number.isFinite(detail.sharePct) ? Math.min(Math.max(detail.sharePct * 4, 0), 100) : 0;

  // Only figures the API returned. (Harvested, yield and production are absent from the district endpoint.)
  const stats = detail
    ? [
        { label: t('panel.areaSown'), value: fmtInt(detail.sownHa), unit: t('unit.ha'), show: Number.isFinite(detail.sownHa) },
        { label: t('panel.rankTile'), value: t('panel.rankValue', { n: detail.rank, total: detail.count }), show: Boolean(detail.rank) },
        { label: t('metric.yala'), value: fmtInt(detail.yalaHa), unit: t('unit.ha'), show: Number.isFinite(detail.yalaHa) },
        { label: t('metric.maha'), value: fmtInt(detail.mahaHa), unit: t('unit.ha'), show: Number.isFinite(detail.mahaHa) },
        { label: t('panel.harvested'), value: fmtInt(detail.harvestedHa), unit: t('unit.ha'), show: Number.isFinite(detail.harvestedHa) },
        { label: t('panel.yield'), value: fmtInt(detail.yieldKgHa), unit: 'kg/ha', show: Number.isFinite(detail.yieldKgHa) },
        { label: t('panel.production'), value: fmtInt(detail.productionMt), unit: 'mt', show: Number.isFinite(detail.productionMt) },
      ].filter((s) => s.show)
    : [];

  return (
    <AnimatePresence>
      {detail && (
        <motion.aside
          key={detail.name}
          initial={{ opacity: 0, y: 24, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 24, scale: 0.98 }}
          transition={{ type: 'spring', stiffness: 320, damping: 30 }}
          className="glass absolute inset-x-2 bottom-2 z-20 max-h-[66%] overflow-y-auto rounded-2xl bg-[#07120e]/90 p-4 md:inset-x-auto md:bottom-3 md:right-3 md:top-3 md:max-h-none md:w-[22rem]"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <span className="rounded-full bg-emerald-400/15 px-2.5 py-0.5 text-[11px] text-emerald-200">{t('panel.province', { name: province(detail.province) })}</span>
              <h2 className="mt-2 truncate text-2xl font-semibold tracking-tight text-white">{district(detail.name)}</h2>
            </div>
            <button
              onClick={onClose}
              aria-label={t('panel.close')}
              className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-white/10 text-emerald-50/70 transition hover:bg-white/10 hover:text-white"
            >
              ✕
            </button>
          </div>

          <button
            type="button"
            onClick={() => onWeather(detail.name)}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-300/30 bg-emerald-400/10 py-2 text-sm font-semibold text-emerald-200 transition hover:bg-emerald-400/20"
          >
            <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-amber-300" />
            {t('wx.title')}
          </button>

          {!detail.hasData ? (
            <p className="mt-6 text-sm text-emerald-100/60">{t('panel.noFigures', { crop: cropLabel })}</p>
          ) : (
            <>
              <div className="mt-4 grid grid-cols-2 gap-2.5">
                {stats.map((s) => (
                  <Stat key={s.label} label={s.label} value={s.value} unit={s.unit} />
                ))}
              </div>

              <div className="mt-5">
                <div className="flex justify-between gap-3 text-xs text-emerald-100/60">
                  <span>{t('panel.share', { crop: cropLabel })}</span>
                  <span className="text-white">{Number.isFinite(detail.sharePct) ? detail.sharePct.toFixed(1) : '—'}%</span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/10">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${shareWidth}%` }}
                    transition={{ duration: 0.7, ease: 'easeOut' }}
                    className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-lime-300"
                  />
                </div>
              </div>
              <p className="mt-4 rounded-xl border border-amber-300/25 bg-amber-300/10 p-2.5 text-[11px] text-amber-100/80">{t('panel.approx')}</p>
            </>
          )}

          <p className="mt-5 text-[11px] text-emerald-100/40">
            {source === 'cached'
              ? t('panel.cached', { age: age ? ` (${age})` : '' })
              : t('panel.source', { age: age ? t('panel.updated', { age }) : '' })}
          </p>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

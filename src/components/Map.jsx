import { lazy, Suspense, useCallback, useMemo } from 'react';
import { motion } from 'framer-motion';
import { fmtInt } from '../api/derive';
import { useI18n } from '../i18n';

// Three.js (~600 kB) is only downloaded when the map first mounts.
const MapScene = lazy(() => import('./MapScene'));

const METRICS = [
  { id: 'area', unit: 'ha' },
  { id: 'maha', unit: 'ha' },
  { id: 'yala', unit: 'ha' },
  { id: 'yield', unit: 'kg/ha' },
];

function Spinner({ label }) {
  return (
    <div className="absolute inset-0 grid place-items-center">
      <div className="flex flex-col items-center gap-3 text-sm text-emerald-100/70">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-400/20 border-t-emerald-300" />
        {label}
      </div>
    </div>
  );
}

export default function Map({ geoState, values, metric, onMetric, available, selected, onSelect, notice }) {
  const { t, district } = useI18n();
  const unit = METRICS.find((m) => m.id === metric)?.unit;
  const unitLabel = unit === 'ha' ? t('unit.ha') : unit;
  // Offer only metrics the data has; before data arrives, just the default one.
  const options = available?.length ? METRICS.filter((m) => available.includes(m.id)) : METRICS.slice(0, 1);
  const range = useMemo(() => {
    const nums = Object.values(values).filter(Number.isFinite);
    return nums.length ? [Math.min(...nums), Math.max(...nums)] : [NaN, NaN];
  }, [values]);
  const format = useCallback((v) => `${fmtInt(v)} ${unitLabel}`, [unitLabel]);

  return (
    <div className="absolute inset-0">
      {geoState.loading || !geoState.geo ? (
        <Spinner label={t('map.loadingGeo')} />
      ) : (
        <Suspense fallback={<Spinner label={t('map.loadingEngine')} />}>
          <MapScene geo={geoState.geo} values={values} selected={selected} onSelect={onSelect} format={format} label={district} noData={t('map.noData')} />
        </Suspense>
      )}

      {/* metric toggle */}
      <div className="absolute left-3 top-3 z-10 flex max-w-[calc(100%-1.5rem)] overflow-x-auto rounded-full border border-white/10 bg-black/40 p-1 backdrop-blur-md">
        {options.map((m) => (
          <button
            key={m.id}
            onClick={() => onMetric(m.id)}
            className="relative rounded-full px-3.5 py-1.5 text-xs font-medium text-emerald-50/80 transition-colors hover:text-white"
          >
            {metric === m.id && (
              <motion.span layoutId="metric-pill" className="absolute inset-0 rounded-full bg-emerald-400/25" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />
            )}
            <span className="relative">{t(`metric.${m.id}`)}</span>
          </button>
        ))}
      </div>

      {/* legend + hints */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-10 max-w-[calc(100%-1.5rem)] space-y-2">
        <div className="w-52 rounded-xl border border-white/10 bg-black/40 px-3 py-2 backdrop-blur-md">
          <div className="h-2 rounded-full bg-gradient-to-r from-teal-800 via-green-500 to-yellow-300" />
          <div className="mt-1 flex justify-between text-[10px] text-emerald-50/70">
            <span>{fmtInt(range[0])}</span>
            <span>{unitLabel}</span>
            <span>{fmtInt(range[1])}</span>
          </div>
        </div>
        <p className="text-[11px] text-emerald-50/50">{t('map.hint')}</p>
        {geoState.approximate && <p className="text-[11px] text-amber-300/80">{t('map.approx')}</p>}
        {notice && <p className="text-[11px] text-amber-300/80">{notice}</p>}
      </div>
    </div>
  );
}

import { motion } from 'framer-motion';
import { useI18n } from '../i18n';

export function LeafIcon({ className = 'h-5 w-5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M6 18C6 10.5 11 6 18 6c0 7.5-5 12-12 12z" />
      <path d="M6 18l7-7" />
    </svg>
  );
}

const BADGE = {
  loading: { key: 'status.loading', box: 'border-white/15 bg-white/5 text-emerald-100/70', dot: 'bg-emerald-100/50' },
  live: { key: 'status.live', box: 'border-emerald-300/30 bg-emerald-400/10 text-emerald-200', dot: 'bg-emerald-300' },
  cached: { key: 'status.cached', box: 'border-amber-300/30 bg-amber-400/10 text-amber-200', dot: 'bg-amber-300' },
  unavailable: { key: 'status.none', box: 'border-white/15 bg-white/5 text-emerald-100/60', dot: 'bg-emerald-100/40' },
};

export default function Header({ status = 'loading', note, refreshing = false, onRefresh, onSettings }) {
  const { t } = useI18n();
  const badge = BADGE[status] ?? BADGE.unavailable;
  return (
    <motion.header
      initial={{ opacity: 0, y: -16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: 'easeOut' }}
      className="flex items-center justify-between px-4 py-3 md:px-6 md:py-4"
    >
      <div className="flex items-center gap-3">
        <motion.span
          animate={{ rotate: [0, -6, 0, 6, 0] }}
          transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
          className="grid h-9 w-9 place-items-center rounded-xl border border-emerald-300/20 bg-emerald-400/10 text-emerald-300"
        >
          <LeafIcon />
        </motion.span>
        <div>
          <h1 className="text-lg font-semibold leading-tight tracking-tight text-white md:text-xl">{t('app.title')}</h1>
          <p className="hidden text-xs text-emerald-100/50 sm:block">{t('app.subtitle')}</p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <span
          title={note || undefined}
          className={`flex items-center gap-2 rounded-full border px-3 py-1 text-xs ${badge.box}`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${badge.dot}`} />
          {t(badge.key)}
        </span>
        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing || status === 'loading'}
            title={t('header.refresh')}
            aria-label={t('header.refresh')}
            className="grid h-7 w-7 place-items-center rounded-full border border-white/10 bg-white/5 text-emerald-100/70 transition hover:bg-white/10 hover:text-white disabled:opacity-40"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            >
              <path d="M21 12a9 9 0 1 1-2.64-6.36" />
              <path d="M21 3v6h-6" />
            </svg>
          </button>
        )}
        {onSettings && (
          <button
            type="button"
            onClick={onSettings}
            title={t('header.settings')}
            aria-label={t('header.settings')}
            className="grid h-7 w-7 place-items-center rounded-full border border-white/10 bg-white/5 text-emerald-100/70 transition hover:bg-white/10 hover:text-white"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="h-3.5 w-3.5" aria-hidden="true">
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </button>
        )}
      </div>
    </motion.header>
  );
}

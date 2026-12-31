import { useEffect, useMemo, useState } from 'react';
import Modal from './Modal';
import { cacheStats, clearCache } from '../api/cache';
import { LANGS } from '../i18n/strings';
import { useI18n } from '../i18n';

// Names of data providers, shown as written in every language.
const CREDITS = [
  ['Department of Agriculture, Sri Lanka', 'https://doa.gov.lk'],
  ['HARTI prices via GoviSaviya', 'https://govisaviya.lk'],
  ['Weather: Open-Meteo.com (CC BY 4.0)', 'https://open-meteo.com'],
  ['Boundaries: UNDP', 'https://www.undp.org'],
  ['Boundaries: geoBoundaries, OpenStreetMap (ODbL 1.0)', 'https://www.geoboundaries.org'],
];

export default function SettingsMenu({ open, onClose }) {
  const { t, lang, setLang } = useI18n();
  const [confirm, setConfirm] = useState(false);
  const stats = useMemo(() => (open ? cacheStats() : { items: 0, kb: 0 }), [open]);
  useEffect(() => {
    if (!open) setConfirm(false);
  }, [open]);

  // The language choice is stored outside the cache, so it survives this.
  const clearAndReload = () => {
    clearCache();
    window.location.reload();
  };

  return (
    <Modal open={open} onClose={onClose} title={t('set.title')} closeLabel={t('set.close')}>
      <section>
        <h3 className="text-[11px] font-medium uppercase tracking-wide text-emerald-100/60">{t('set.language')}</h3>
        <div className="mt-2 grid grid-cols-3 gap-2" role="radiogroup" aria-label={t('set.language')}>
          {LANGS.map((l) => (
            <button
              key={l.id}
              type="button"
              role="radio"
              aria-checked={lang === l.id}
              onClick={() => setLang(l.id)}
              className={`rounded-xl border px-3 py-2.5 text-sm transition ${lang === l.id ? 'border-emerald-300/50 bg-emerald-400/15 text-white' : 'border-white/10 bg-white/[0.03] text-emerald-100/70 hover:bg-white/10'}`}
            >
              {l.label}
            </button>
          ))}
        </div>
      </section>

      <section className="mt-5">
        <h3 className="text-[11px] font-medium uppercase tracking-wide text-emerald-100/60">{t('set.data')}</h3>
        <p className="mt-2 text-xs text-emerald-100/60">{t('set.cacheInfo', { n: stats.items, kb: stats.kb })}</p>
        <p className="mt-1 text-[11px] text-emerald-100/40">{t('set.clearHelp')}</p>
        {confirm ? (
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={clearAndReload} className="flex-1 rounded-xl bg-rose-500/80 px-3 py-2.5 text-sm font-medium text-white transition hover:bg-rose-500">
              {t('set.confirm')}
            </button>
            <button type="button" onClick={() => setConfirm(false)} className="rounded-xl border border-white/10 px-4 py-2.5 text-sm text-emerald-100/80 transition hover:bg-white/10">
              {t('set.cancel')}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirm(true)}
            disabled={stats.items === 0}
            className="mt-3 w-full rounded-xl glass-tile px-3 py-2.5 text-sm text-white transition hover:bg-white/10 disabled:opacity-40"
          >
            {t('set.clear')}
          </button>
        )}
      </section>

      <section className="mt-5">
        <h3 className="text-[11px] font-medium uppercase tracking-wide text-emerald-100/60">{t('set.about')}</h3>
        <p className="mt-2 text-xs leading-relaxed text-emerald-100/60">{t('set.aboutText')}</p>
        <ul className="mt-2 space-y-1 text-[11px] text-emerald-100/50">
          {CREDITS.map(([name, url]) => (
            <li key={url}><a href={url} target="_blank" rel="noreferrer" className="underline">{name}</a></li>
          ))}
        </ul>
        {lang !== 'en' && <p className="mt-2 text-[11px] leading-relaxed text-amber-200/70">{t('set.translationNote')}</p>}
      </section>
    </Modal>
  );
}

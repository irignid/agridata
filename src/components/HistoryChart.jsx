import { fmtInt } from '../api/derive';
import { useI18n } from '../i18n';

/**
 * National Maha + Yala bars per year. Each bar is also a year selector (tap the selected one again to go back to the
 * current season). `message` replaces the bars when there is no history to show.
 */
export default function HistoryChart({ points, selectedYear, onSelect, title, playing, onTogglePlay, canPlay, message }) {
  const { t, season } = useI18n();
  const max = Math.max(1, ...points.map((p) => (p.status === 'ready' ? p.sown : 0)));
  const sel = points.find((p) => p.year === String(selectedYear));

  let caption = '';
  if (sel?.status === 'ready') caption = `${t('hist.total', { year: sel.label, ha: fmtInt(sel.sown) })} · ${t('hist.split', { maha: fmtInt(sel.maha), yala: fmtInt(sel.yala) })}`;
  else if (points.some((p) => p.status === 'loading')) caption = t('hist.loading');

  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <h3 className="min-w-0 truncate text-[11px] font-medium uppercase tracking-wide text-emerald-100/60" title={title}>{title}</h3>
        <button
          type="button"
          onClick={onTogglePlay}
          disabled={!canPlay}
          title={playing ? t('hist.pause') : t('hist.play')}
          aria-label={playing ? t('hist.pause') : t('hist.play')}
          className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-white/10 bg-white/5 text-[10px] text-emerald-100/80 transition hover:bg-white/10 disabled:opacity-30"
        >
          {playing ? '❚❚' : '▶'}
        </button>
      </div>

      {message ? (
        <p className="mt-3 text-[11px] leading-snug text-emerald-100/60">{message}</p>
      ) : (
        <>
          <div className="mt-2 flex items-stretch gap-1" role="group" aria-label={title}>
            {points.map((p) => {
              const active = p.year === String(selectedYear);
              return (
                <button
                  key={p.year}
                  type="button"
                  onClick={() => onSelect(active ? null : p.year)}
                  aria-pressed={active}
                  disabled={p.status !== 'ready'}
                  title={p.status === 'ready' ? `${p.label}: ${fmtInt(p.sown)}` : t('hist.loading')}
                  className={`flex min-w-0 flex-1 flex-col items-center rounded-md px-0.5 pb-1 pt-1 transition ${active ? 'bg-white/10 ring-1 ring-emerald-300/40' : 'hover:bg-white/5'}`}
                >
                  <span className="flex h-16 w-full flex-col justify-end">
                    {p.status === 'ready' ? (
                      <>
                        <span className="block w-full rounded-t-sm bg-emerald-400/80" style={{ height: `${(p.maha / max) * 100}%` }} />
                        <span className="block w-full bg-amber-300/80" style={{ height: `${(p.yala / max) * 100}%` }} />
                      </>
                    ) : (
                      <span className="block h-5 w-full animate-pulse rounded-sm bg-white/10" />
                    )}
                  </span>
                  <span className={`mt-1 text-[9px] ${active ? 'text-white' : 'text-emerald-100/50'}`}>{p.short ?? ''}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-1.5 flex items-center gap-3 text-[10px] text-emerald-100/50">
            <span className="flex items-center gap-1"><i className="inline-block h-2 w-2 rounded-sm bg-emerald-400/80" />{season('Maha')}</span>
            <span className="flex items-center gap-1"><i className="inline-block h-2 w-2 rounded-sm bg-amber-300/80" />{season('Yala')}</span>
          </div>
          <p className="mt-1 text-[11px] leading-snug text-emerald-100/70">{caption}</p>
          <p className="mt-1 text-[10px] leading-snug text-emerald-100/40">{t('hist.note')}</p>
        </>
      )}
    </div>
  );
}

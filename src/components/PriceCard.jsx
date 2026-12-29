import Sparkline from './Sparkline';
import { daysOld } from '../api/prices';
import { fmtInt } from '../api/derive';
import { useI18n } from '../i18n';

const selectCls = 'min-w-0 max-w-full rounded-lg border border-white/10 bg-[#0b1a14] px-1.5 py-1 text-[11px] text-white outline-none focus:border-emerald-300/50';

/**
 * Wholesale price of the selected crop: the newest listed market first, a market picker, change on the previous day, a
 * short trend and the date. `entries` come from `findPrices`; the card says plainly when a crop is not priced.
 */
export default function PriceCard({ state, entry, entries = [], onMarket, onMore, canLoadMore = false, now = Date.now() }) {
  const { t, market, date } = useI18n();

  if (state === 'loading') return <p className="text-[11px] text-emerald-100/50">{t('price.loading')}</p>;
  if (state !== 'ready' || !entry) {
    return (
      <div className="text-[11px] leading-snug text-emerald-100/50">
        <p>{t('price.none')}</p>
        {canLoadMore && (
          <button type="button" onClick={onMore} className="mt-1 text-emerald-200 underline-offset-2 hover:underline">
            {t('price.search')}
          </button>
        )}
      </div>
    );
  }

  const it = entry.item;
  const change = it.changePct;
  const pct = Number.isFinite(change) ? `${change >= 0 ? '+' : ''}${change.toFixed(1)}%` : null;
  const age = daysOld(entry.latestDate, now);
  const unit = { kg: t('unit.kg'), fruit: t('unit.fruit') }[it.unit.toLowerCase()] ?? it.unit;
  const showRange = Number.isFinite(it.min) && Number.isFinite(it.max) && it.min !== it.max;
  const multi = entries.length > 1 || canLoadMore;

  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="min-w-0 truncate text-[11px] font-medium uppercase tracking-wide text-emerald-100/60">
          {t('price.title')} · {t('price.wholesale')}
        </h3>
        {pct && (
          <span
            className={`shrink-0 text-[11px] font-medium ${change > 0 ? 'text-emerald-300' : change < 0 ? 'text-rose-300' : 'text-emerald-100/50'}`}
            title={t('price.vsPrev', { pct })}
          >
            {change > 0 ? '▲' : change < 0 ? '▼' : '•'} {pct}
          </span>
        )}
      </div>

      <p className="mt-1 text-lg font-semibold text-white">
        {t('price.rs', { n: fmtInt(it.price) })}
        <span className="ml-1 text-xs font-normal text-emerald-100/50">/ {unit}</span>
      </p>
      {showRange && (
        <p className="text-[11px] text-emerald-100/60">
          {t('price.range')} {fmtInt(it.min)}–{fmtInt(it.max)}
        </p>
      )}

      <Sparkline values={it.series.map((p) => p.price)} label={t('price.title')} className="mt-1 text-emerald-300/80" />

      <div className="mt-1.5">
        {multi ? (
          <select
            value={entry.marketId}
            onChange={(e) => (e.target.value === '__more' ? onMore() : onMarket(e.target.value))}
            aria-label={t('price.title')}
            className={selectCls}
          >
            {entries.map((e) => (
              <option key={e.marketId} value={e.marketId}>{market(e.marketId)}</option>
            ))}
            {canLoadMore && <option value="__more">{t('price.more')}</option>}
          </select>
        ) : (
          <p className="text-[11px] text-emerald-100/70">{market(entry.marketId)}</p>
        )}
      </div>

      <p className={`mt-1 text-[10px] ${age > 3 ? 'text-amber-200/80' : 'text-emerald-100/40'}`}>
        {t('price.asOf', { date: date(entry.latestDate) })}
        {age > 3 ? ` · ${t('price.old', { n: age })}` : ''}
      </p>
      <p className="truncate text-[10px] text-emerald-100/40" title={it.item}>{t('price.item', { item: it.item })}</p>
      <p className="truncate text-[10px] text-emerald-100/40">{t('price.source')}</p>
    </div>
  );
}

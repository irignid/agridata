import { useMemo, useState } from 'react';
import Modal from './Modal';
import { RISK_STYLE } from './riskStyle';
import { fmtInt } from '../api/derive';
import { useI18n } from '../i18n';

const num = (v) => (Number.isFinite(v) ? v : -Infinity);

/** Search, group filter and sort over every crop the app can show (season figures or yearly history). */
export function filterAndSortCrops(options, { q = '', group = '', seasonOnly = false, sort = 'az', localName = (n) => n }) {
  const needle = q.trim().toLowerCase();
  const byName = (a, b) => a.name.localeCompare(b.name);
  const sorters = {
    az: byName,
    area: (a, b) => num(b.currentHa) - num(a.currentHa) || byName(a, b),
    risk: (a, b) => num(b.risk.score) - num(a.risk.score) || byName(a, b),
  };
  return options
    .filter((o) => (!group || o.group === group) && (!seasonOnly || o.hasSeason))
    .filter((o) => !needle || o.name.toLowerCase().includes(needle) || localName(o.name).toLowerCase().includes(needle))
    .sort(sorters[sort] ?? byName);
}

const field = 'rounded-lg border border-white/10 bg-[#0b1a14] px-2 py-1.5 text-xs text-white outline-none focus:border-emerald-300/50';

export default function CropPicker({ options, selected, onSelect }) {
  const { t, crop: tc } = useI18n();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('az');
  const [group, setGroup] = useState('');
  const [seasonOnly, setSeasonOnly] = useState(false);

  const groups = useMemo(() => [...new Set(options.map((o) => o.group))].sort(), [options]);
  const rows = useMemo(
    () => filterAndSortCrops(options, { q, group, seasonOnly, sort, localName: tc }),
    [options, q, group, seasonOnly, sort, tc],
  );

  const choose = (o) => {
    onSelect(o.id);
    setOpen(false);
    setQ('');
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className="flex w-full items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0b1a14] px-3 py-2 text-left transition hover:border-emerald-300/40"
      >
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold text-white">{selected ? tc(selected.name) : '—'}</span>
          <span className="block truncate text-[11px] text-emerald-100/50">{selected?.group && tc(selected.group)}</span>
        </span>
        <span aria-hidden="true" className="text-emerald-100/60">▾</span>
      </button>

      <Modal open={open} onClose={() => setOpen(false)} title={t('pick.choose')} closeLabel={t('set.close')} wide>
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && rows[0] && choose(rows[0])}
          placeholder={t('pick.search')}
          aria-label={t('pick.search')}
          className="w-full rounded-xl border border-white/10 bg-[#0b1a14] px-3 py-2.5 text-sm text-white outline-none placeholder:text-emerald-100/40 focus:border-emerald-300/50"
        />
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label={t('pick.sort')} className={field}>
            <option value="az">{t('pick.sort')}: {t('pick.az')}</option>
            <option value="area">{t('pick.sort')}: {t('pick.area')}</option>
            <option value="risk">{t('pick.sort')}: {t('pick.risk')}</option>
          </select>
          <select value={group} onChange={(e) => setGroup(e.target.value)} aria-label={t('pick.group')} className={`${field} max-w-[11rem]`}>
            <option value="">{t('pick.all')}</option>
            {groups.map((g) => (
              <option key={g} value={g}>{tc(g)}</option>
            ))}
          </select>
          <label className="flex items-center gap-1.5 text-xs text-emerald-100/70">
            <input type="checkbox" checked={seasonOnly} onChange={(e) => setSeasonOnly(e.target.checked)} className="accent-emerald-400" />
            {t('pick.seasonOnly')}
          </label>
        </div>
        <p className="mt-2 text-[11px] text-emerald-100/50">{t('pick.count', { n: rows.length })}</p>

        <ul className="mt-1 divide-y divide-white/5">
          {rows.map((o) => (
            <li key={o.id}>
              <button
                type="button"
                onClick={() => choose(o)}
                aria-current={selected?.id === o.id}
                className={`flex w-full items-center justify-between gap-3 rounded-lg px-2 py-2.5 text-left transition hover:bg-white/5 ${selected?.id === o.id ? 'bg-emerald-400/10' : ''}`}
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm text-white">{tc(o.name)}</span>
                  <span className="block truncate text-[11px] text-emerald-100/45">{tc(o.name) !== o.name ? `${o.name} · ` : ''}{tc(o.group)}</span>
                </span>
                <span className="flex shrink-0 items-center gap-2 text-xs text-emerald-100/60">
                  {o.hasSeason && Number.isFinite(o.currentHa) && <span>{fmtInt(o.currentHa)} {t('unit.ha')}</span>}
                  {o.risk.score !== null && (
                    <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium uppercase ${RISK_STYLE[o.risk.level]}`}>{Math.round(o.risk.score)}</span>
                  )}
                </span>
              </button>
            </li>
          ))}
          {rows.length === 0 && <li className="px-2 py-6 text-center text-sm text-emerald-100/50">{t('pick.none')}</li>}
        </ul>
      </Modal>
    </>
  );
}

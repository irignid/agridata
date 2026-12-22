import { useCallback, useMemo, useState } from 'react';
import { DISTRICTS } from '../data/districts';

/** Selected-district state plus the derived stats shown in the side panel. */
export function useDistrict({ districts }) {
  const [selected, setSelected] = useState(null);
  const select = useCallback((name) => setSelected(name || null), []);
  const clear = useCallback(() => setSelected(null), []);

  const detail = useMemo(() => {
    if (!selected) return null;
    const d = districts?.byDistrict?.[selected] ?? null;
    const meta = DISTRICTS.find((x) => x.name === selected);
    if (!meta) return null;

    const all = districts?.byDistrict ? Object.entries(districts.byDistrict) : [];
    const totalSown = all.reduce((a, [, v]) => a + (Number.isFinite(v.sownHa) ? v.sownHa : 0), 0);
    const ranked = [...all].sort((a, b) => b[1].sownHa - a[1].sownHa).map(([n]) => n);
    const rankIdx = ranked.indexOf(selected);
    const yields = all.map(([, v]) => v.yieldKgHa).filter(Number.isFinite);
    const avgYield = yields.length ? yields.reduce((a, b) => a + b, 0) / yields.length : NaN;

    return {
      name: selected,
      province: meta.province,
      hasData: Boolean(d),
      sownHa: d?.sownHa ?? NaN,
      mahaHa: d?.mahaHa ?? NaN,
      yalaHa: d?.yalaHa ?? NaN,
      harvestedHa: d?.harvestedHa ?? NaN,
      yieldKgHa: d?.yieldKgHa ?? NaN,
      productionMt:
        d && Number.isFinite(d.harvestedHa) && Number.isFinite(d.yieldKgHa)
          ? (d.harvestedHa * d.yieldKgHa) / 1000
          : NaN,
      sharePct: d && totalSown > 0 ? (d.sownHa / totalSown) * 100 : NaN,
      rank: rankIdx >= 0 ? rankIdx + 1 : null,
      count: ranked.length,
      nationalAvgYield: avgYield,
    };
  }, [selected, districts]);

  return { selected, select, clear, detail };
}

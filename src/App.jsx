import { useCallback, useEffect, useMemo, useState } from 'react';
import Header from './components/Header';
import Map from './components/Map';
import DistrictPanel from './components/DistrictPanel';
import CropPanel from './components/CropPanel';
import CropCards from './components/CropCards';
import SettingsMenu from './components/SettingsMenu';
import PlantView from './components/PlantView';
import WeatherView from './components/WeatherView';
import { buildCropOptions, cropRiskList } from './risk/cropRisks';
import { useApi } from './hooks/useApi';
import { useGeo } from './hooks/useGeo';
import { useDistrict } from './hooks/useDistrict';
import { useVegCategory } from './hooks/useVegCategory';
import { usePrices } from './hooks/usePrices';
import { useYearSeries } from './hooks/useYearSeries';
import { DATA_YEAR, ENDPOINTS, PRICE_MARKETS, SEASON_ID, VEG_CATEGORIES, historicalPath, historyYears } from './api/config';
import { defaultEntry, findPrices } from './api/prices';
import { formatAge } from './api/cache';
import { normalizeCropList, normalizeHistory, normalizeSeason, normalizeSeasonList } from './api/normalize';
import { agriYearLabel, deriveCards, deriveKpis, findSeason, historyPoints, historyTotals, mergeVeg, previousSameSeason, yearTotals } from './api/derive';
import { useI18n } from './i18n';

const METRIC_KEYS = { area: 'sownHa', maha: 'mahaHa', yala: 'yalaHa', yield: 'yieldKgHa' };
const YEARS = historyYears();
const DISTRICT_YEAR = String(DATA_YEAR); // the only year the district endpoint has data for
const WANTED = [DISTRICT_YEAR];

export default function App() {
  const { t, crop: tc } = useI18n();
  const geo = useGeo();
  const season = useApi('season', { path: ENDPOINTS.season, normalize: normalizeSeason });
  // Only names the data season; if it fails the cards fall back to other labels, so it is not in `sources`.
  const seasonList = useApi('seasons', { path: ENDPOINTS.seasons, normalize: normalizeSeasonList });
  const catalog = useApi('crops:v2', { path: ENDPOINTS.crops, normalize: normalizeCropList });

  // Glut-risk baseline: the same kind of season one year earlier.
  const baselineSeason = useMemo(
    () => previousSameSeason(seasonList.data, findSeason(seasonList.data, SEASON_ID)),
    [seasonList.data],
  );
  const cat1 = useVegCategory(VEG_CATEGORIES[0], baselineSeason?.id);
  const cat2 = useVegCategory(VEG_CATEGORIES[1], baselineSeason?.id);
  const veg = useMemo(() => mergeVeg(cat1.veg.data, cat2.veg.data), [cat1.veg.data, cat2.veg.data]);
  const vegBaseline = useMemo(
    () => (baselineSeason ? mergeVeg(cat1.base.data, cat2.base.data) : null),
    [baselineSeason, cat1.base.data, cat2.base.data],
  );
  const vegTargets = useMemo(
    () => [...(cat1.targets.data ?? []), ...(cat2.targets.data ?? [])],
    [cat1.targets.data, cat2.targets.data],
  );

  // Every crop the picker offers: those with season figures (and a risk score), then the DOA master list.
  const options = useMemo(
    () =>
      buildCropOptions({
        risks: cropRiskList({
          paddy: season.data ? { currentHa: season.data.currentHa, targetHa: season.data.targetHa } : null,
          veg,
          vegBaseline,
          vegTargets,
        }),
        catalog: catalog.data,
      }),
    [season.data, veg, vegBaseline, vegTargets, catalog.data],
  );

  const [cropId, setCropId] = useState('paddy');
  // null = the current season / district map; a year = that year's national history, shown on the cards and chart.
  const [year, setYear] = useState(null);
  const [metric, setMetric] = useState('area');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [weatherFor, setWeatherFor] = useState(null); // district whose forecast popup is open
  const closeWeather = useCallback(() => setWeatherFor(null), []);
  const [plantOpen, setPlantOpen] = useState(false);
  const closePlant = useCallback(() => setPlantOpen(false), []);
  const [playing, setPlaying] = useState(false);
  const option = options.find((o) => o.id === cropId) ?? options.find((o) => o.id === 'paddy') ?? options[0] ?? null;
  const numericId = option?.numericId ?? null;

  // District figures exist for DATA_YEAR only (older years come back empty), so that is the one year requested.
  const series = useYearSeries(numericId, WANTED);
  const cell = series.get(DISTRICT_YEAR);
  const activeData = cell?.data && !cell.data.empty ? cell.data : null;
  const yearLoading = Boolean(numericId) && (!cell || cell.status === 'loading');

  // National history for the chart: one request per crop, tagged so another crop's rows are never shown.
  const history = useApi(`hist:${numericId ?? '-'}`, {
    path: numericId ? historicalPath(numericId) : '',
    normalize: (json) => {
      const d = normalizeHistory(json);
      return d ? { ...d, cropId: numericId } : null;
    },
  });
  const histData = history.data?.cropId === numericId ? history.data : null;
  // Wholesale market prices (HARTI via GoviSaviya): the newest-dated market that lists this crop, unless one is picked.
  const prices = usePrices();
  const [priceMarket, setPriceMarket] = useState(null);
  const marketData = useMemo(() => Object.fromEntries(PRICE_MARKETS.map((m) => [m.id, prices.cells[m.id]?.data ?? null])), [prices.cells]);
  const priceEntries = useMemo(() => (option ? findPrices(option.name, marketData, PRICE_MARKETS) : []), [option, marketData]);
  const priceLoading = PRICE_MARKETS.filter((m) => prices.all || m.primary).some((m) => {
    const c = prices.cells[m.id];
    return !c || c.status === 'loading';
  });
  const price = {
    state: priceEntries.length ? 'ready' : priceLoading ? 'loading' : 'none',
    entry: priceEntries.find((e) => e.marketId === priceMarket) ?? defaultEntry(priceEntries),
    entries: priceEntries,
    onMarket: setPriceMarket,
    onMore: prices.loadAll,
    canLoadMore: !prices.all,
  };

  const yearLabel = year == null ? DISTRICT_YEAR : agriYearLabel(year); // history years are agricultural years: 2024 = 2024/25
  const prevLabel = year == null ? '' : agriYearLabel(Number(year) - 1);

  const { selected, select, clear, detail } = useDistrict({ districts: activeData });

  const primary = {
    loading: yearLoading,
    refreshing: false,
    data: activeData,
    source: cell?.source ?? null,
    error: cell?.status === 'error' ? cell.error : null,
    fetchedAt: cell?.fetchedAt ?? null,
  };
  const sources = [season, cat1.veg, primary];
  const anyLoading = sources.some((s) => s.loading);
  const anyRefreshing = sources.some((s) => s.refreshing);
  const anyData = sources.some((s) => Boolean(s.data));
  const anyCached = sources.some((s) => s.source === 'cached');
  const failure = sources.find((s) => s.error)?.error ?? null;
  const oldestFetchedAt = useMemo(() => {
    const times = sources.map((s) => s.fetchedAt).filter(Number.isFinite);
    return times.length ? Math.min(...times) : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [season.fetchedAt, cat1.veg.fetchedAt, cell?.fetchedAt]);

  const status = anyLoading && !anyData ? 'loading' : !anyData ? 'unavailable' : anyCached ? 'cached' : 'live';
  const age = formatAge(oldestFetchedAt);

  const note = useMemo(() => {
    if (status === 'loading') return 'Fetching agricultural data…';
    if (status === 'unavailable') return failure ? `No cached data available (${failure}).` : 'No data available yet.';
    if (status === 'cached') {
      return failure
        ? `Showing cached data${age ? ` (${age})` : ''}. Latest refresh failed: ${failure}.`
        : `Showing cached data${age ? ` (${age})` : ''}.`;
    }
    return age ? `Live data · updated ${age}.` : 'Live data.';
  }, [status, failure, age]);

  // Why the map is empty, when it is.
  const cropName = option ? tc(option.name) : '';
  let mapNotice = '';
  if (option && !activeData) {
    if (!numericId) mapNotice = catalog.loading ? t('map.loadingCrop', { crop: cropName, year: DISTRICT_YEAR }) : t('map.noCropId', { crop: cropName });
    else if (yearLoading) mapNotice = t('map.loadingCrop', { crop: cropName, year: DISTRICT_YEAR });
    else mapNotice = t('map.noCropData', { crop: cropName, year: DISTRICT_YEAR });
  } else if (year != null) {
    mapNotice = t('map.yearOnly', { year: DISTRICT_YEAR });
  } else if (status === 'cached' && failure) {
    mapNotice = `Showing cached figures${age ? ` (${age})` : ''}.`;
  }

  const kpis = useMemo(
    () =>
      anyData
        ? deriveKpis({ districts: activeData, season: season.data, veg, seasonMeta: findSeason(seasonList.data, SEASON_ID) })
        : null,
    [anyData, activeData, season.data, veg, seasonList.data],
  );

  const cards = useMemo(() => {
    const ranked = options.filter((o) => o.hasSeason && Number.isFinite(o.currentHa)).sort((a, b) => b.currentHa - a.currentHa);
    const hist = year == null ? null : historyTotals(histData, year);
    return deriveCards({
      option,
      year,
      totals: hist ?? (year == null ? yearTotals(activeData) : null),
      prevTotals: hist ? historyTotals(histData, Number(year) - 1) : null,
      rank: option ? ranked.findIndex((o) => o.id === option.id) + 1 : 0,
      count: ranked.length,
    });
  }, [option, options, year, histData, activeData]);

  const values = useMemo(() => {
    if (!activeData) return {};
    const key = METRIC_KEYS[metric] ?? 'sownHa';
    return Object.fromEntries(Object.entries(activeData.byDistrict).map(([name, d]) => [name, d[key]]));
  }, [activeData, metric]);

  const availableMetrics = useMemo(() => {
    const rows = activeData ? Object.values(activeData.byDistrict) : [];
    return Object.keys(METRIC_KEYS).filter((id) => rows.some((d) => Number.isFinite(d[METRIC_KEYS[id]])));
  }, [activeData]);
  // A crop or year may lack a metric the previous one had: fall back to one that exists.
  useEffect(() => {
    if (availableMetrics.length && !availableMetrics.includes(metric)) setMetric(availableMetrics[0]);
  }, [availableMetrics, metric]);

  // History chart: national Maha + Yala per year (the DOA publishes no district split before DATA_YEAR).
  const points = useMemo(
    () => (histData ? historyPoints(histData, YEARS.length) : history.loading ? YEARS.slice().reverse().map((y) => ({ year: y, short: '', status: 'loading' })) : []),
    [histData, history.loading],
  );
  const historyMessage = points.length
    ? ''
    : history.error && history.error !== 'Unexpected response shape' && history.error !== 'Endpoint not configured'
      ? t('hist.failed', { error: history.error })
      : t('hist.none');
  const readyYears = points.filter((p) => p.status === 'ready').map((p) => p.year);
  const readyKey = readyYears.join(',');
  const canPlay = readyYears.length > 1;

  useEffect(() => {
    if (!playing) return undefined;
    const next = readyYears[(year == null ? -1 : readyYears.indexOf(year)) + 1];
    if (!next) {
      setPlaying(false);
      return undefined;
    }
    const id = setTimeout(() => setYear(next), 1500);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, year, readyKey]);

  const togglePlay = () => {
    if (playing) return setPlaying(false);
    if (year == null || year === readyYears[readyYears.length - 1] || !readyYears.includes(year)) setYear(readyYears[0]);
    return setPlaying(true);
  };
  const pickYear = (y) => {
    setPlaying(false);
    setYear(y);
  };
  const pickCrop = (id) => {
    setPlaying(false);
    setYear(null);
    setPriceMarket(null);
    setCropId(id);
  };

  const refreshAll = useCallback(() => {
    season.refresh();
    seasonList.refresh();
    cat1.veg.refresh();
    cat2.veg.refresh();
    catalog.refresh();
    series.refresh();
    history.refresh();
    prices.refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [season.refresh, seasonList.refresh, cat1.veg.refresh, cat2.veg.refresh, catalog.refresh, series.refresh, history.refresh, prices.refresh]);

  useEffect(() => {
    // With the forecast open, Escape closes only the popup, not the district card under it.
    const onKey = (e) => e.key === 'Escape' && !weatherFor && !plantOpen && clear();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [clear, weatherFor, plantOpen]);

  return (
    <div className="flex min-h-screen flex-col md:h-screen">
      <Header status={status} note={note} refreshing={anyRefreshing} onRefresh={refreshAll} onSettings={() => setSettingsOpen(true)} />

      <main className="flex min-h-0 flex-1 flex-col gap-3 px-3 pb-3 md:px-6 md:pb-6">
        <CropCards image={catalog.data?.find((c) => c.id === option?.numericId)?.image} loading={catalog.loading || (year == null ? yearLoading : history.loading)} cards={cards} option={option} yearLabel={yearLabel} prevLabel={prevLabel} season={kpis?.season} baselineLabel={baselineSeason?.name ?? null} />

        <section className="glass flex min-h-0 flex-1 flex-col overflow-hidden rounded-3xl md:flex-row">
          <CropPanel
            className="shrink-0 border-b border-white/10 md:w-[19rem] md:overflow-y-auto md:border-b-0 md:border-r"
            option={option}
            options={options}
            onSelect={pickCrop}
            onPlant={() => setPlantOpen(true)}
            price={price}
            baselineLabel={baselineSeason?.name ?? null}
            history={{ points, selectedYear: year, onSelect: pickYear, playing, onTogglePlay: togglePlay, canPlay, message: historyMessage }}
          />
          <div className="relative h-[70vh] min-h-[24rem] md:h-auto md:min-h-0 md:flex-1">
            <Map
              geoState={geo}
              values={values}
              metric={metric}
              onMetric={setMetric}
              available={availableMetrics}
              selected={selected}
              onSelect={select}
              notice={mapNotice}
            />
            <DistrictPanel detail={detail} onClose={clear} onWeather={setWeatherFor} source={primary.source} fetchedAt={primary.fetchedAt} cropName={option?.name} />
          </div>
        </section>
      </main>

      {weatherFor && <WeatherView key={weatherFor} name={weatherFor} onPick={setWeatherFor} onClose={closeWeather} />}
      {plantOpen && (
        <PlantView options={options} marketData={marketData} markets={PRICE_MARKETS} baselineLabel={baselineSeason?.name ?? null}
          onPick={(id) => { pickCrop(id); closePlant(); }} onClose={closePlant} />
      )}
      <SettingsMenu open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}

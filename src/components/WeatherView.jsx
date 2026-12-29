import { useEffect, useState } from 'react';
import { useApi } from '../hooks/useApi';
import { nearbyUrl, normalizeWeather, sky, weatherUrl } from '../api/weather';
import { DISTRICTS } from '../data/districts';
import { useI18n } from '../i18n';
import Modal from './Modal';
import TimeWheel from './TimeWheel';
import WeatherObject from './WeatherObject';

// A faint sky tint behind the 3D object, over the dashboard's dark glass.
const TINT = { clear: '#facc15', cloud: '#94a3b8', fog: '#a7b4ae', rain: '#38bdf8', storm: '#a78bfa', night: '#818cf8' };
const TILE = 'glass-tile rounded-2xl';
const UV = [[3, 'uvLow'], [6, 'uvMid'], [8, 'uvHigh'], [Infinity, 'uvMax']];
const minutes = (hm) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3));

function Bars({ values, max, labels }) {
  return (
    <div className="flex h-16 items-end gap-[3px]">
      {values.map((v, i) => (
        <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
          <span className="w-full max-w-[6px] rounded-full bg-emerald-300/80" style={{ height: `${Math.max(((v || 0) / max) * 100, 4)}%` }} />
          {labels && <span className="text-[9px] text-emerald-100/40">{labels[i]}</span>}
        </div>
      ))}
    </div>
  );
}

const colomboNow = () => {
  const [h, m] = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Colombo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date()).split(':');
  return Number(h) * 60 + Number(m);
};

/** The four closest districts, fetched together; tapping one switches the popup to it. */
function Nearby({ place, onPick }) {
  const { t, district } = useI18n();
  const near = DISTRICTS.filter((d) => d.name !== place.name)
    .sort((a, b) => Math.hypot(a.lat - place.lat, a.lon - place.lon) - Math.hypot(b.lat - place.lat, b.lon - place.lon))
    .slice(0, 4);
  const res = useApi(`wxn:${place.name}`, {
    path: nearbyUrl(near),
    normalize: (json) => (Array.isArray(json) ? { place: place.name, list: json.map((j) => j.current) } : null),
  });
  if (res.data?.place !== place.name) return null;
  return (
    <section>
      <h3 className="mb-2 text-sm font-semibold text-white">{t('wx.nearby')}</h3>
      <div className="grid grid-cols-2 gap-2">
        {near.map((d, i) => (
          <button key={d.name} type="button" onClick={() => onPick(d.name)} className={`${TILE} p-3 text-left transition hover:bg-white/10`}>
            <p className="text-2xl font-bold text-white">{Math.round(res.data.list[i]?.temperature_2m)}°</p>
            <p className="truncate text-xs text-emerald-100/70">{district(d.name)}</p>
            <p className="text-[11px] text-emerald-100/40">{t(`wx.${sky(res.data.list[i]?.weather_code)}`)}</p>
          </button>
        ))}
      </div>
    </section>
  );
}

/** Weather popup for one district. Mounted only while open, so nothing is fetched until asked for. */
export default function WeatherView({ name, onPick, onClose }) {
  const { t, district, date } = useI18n();
  const [picked, setPicked] = useState(null); // minutes after midnight; null follows the real clock
  const [clock, setClock] = useState(colomboNow);
  useEffect(() => {
    const id = setInterval(() => setClock(colomboNow()), 15000);
    return () => clearInterval(id);
  }, []);
  const time = picked ?? clock;
  const hh = Math.floor(time / 60);
  const mm = time % 60;
  const place = DISTRICTS.find((d) => d.name === name) ?? DISTRICTS[0];
  const res = useApi(`wx3:${place.name}`, {
    path: weatherUrl(place),
    normalize: (json) => {
      const w = normalizeWeather(json);
      return w ? { ...w, place: place.name } : null;
    },
  });
  const w = res.data?.place === place.name ? res.data : null; // never show another district's sky
  const today = w?.days[0];
  const rise = today?.sunrise ? minutes(today.sunrise) : 360;
  const set = today?.sunset ? minutes(today.sunset) : 1080;
  const night = time < rise || time >= set;
  const at = w?.today[hh];
  const next = w?.today[Math.min(hh + 1, 23)];
  const shown = !w ? null : {
    ...at, night,
    temp: at.temp + (next.temp - at.temp) * (mm / 60),
    ...(picked == null && { temp: w.now.temp, feels: w.now.feels, humidity: w.now.humidity, wind: w.now.wind, sky: w.now.sky }),
  };
  const glow = Math.abs(time - rise) < 60 || Math.abs(time - set) < 60 ? '#fb923c' : night ? TINT.night : TINT[shown?.sky ?? 'cloud'];
  const rainWeek = w?.days.reduce((a, d) => a + (d.mm || 0), 0);

  const light = today?.sunrise && today?.sunset ? set - rise : null;
  const soon = w?.today.slice(hh, hh + 8) ?? [];

  return (
    <Modal open size="xl" onClose={onClose} title={`${t('wx.title')} · ${district(place.name)}`} closeLabel={t('wx.close')}>
      {!w ? (
        <div className="grid min-h-[16rem] place-content-center gap-3 text-center text-sm text-emerald-100/60">
          <p>{res.error ? t('wx.failed', { error: res.error }) : t('status.loading')}</p>
          {res.error && <button type="button" onClick={res.refresh} className={`${TILE} justify-self-center px-4 py-2 text-white`}>{t('wx.retry')}</button>}
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-[1.2fr_1fr]">
          <div className="min-w-0 space-y-3">
            <div className={`${TILE} p-4 transition-colors duration-700`} style={{ backgroundColor: night ? 'rgba(30, 27, 75, 0.55)' : `${glow}1f`, backgroundImage: `radial-gradient(circle at 78% 40%, ${glow}55, transparent 65%)` }}>
              <div className="flex items-center">
                <div className="min-w-0 flex-1">
                  <p className="text-xl font-semibold text-white">{date(today.date)}</p>
                  <p className="mt-2 text-6xl font-bold tracking-tighter tabular-nums text-white">{Math.round(shown.temp)}°C</p>
                  <p className="text-xs text-emerald-100/60">↑ {Math.round(today.max)}° ↓ {Math.round(today.min)}°</p>
                </div>
                <div className="h-44 w-44 shrink-0 sm:w-56"><WeatherObject sky={shown.sky} night={night} time={time} /></div>
              </div>
              <p className="text-right text-2xl font-semibold text-white">{t(`wx.${shown.sky}`)}</p>
              <p className="text-right text-xs text-emerald-100/60">
                {t('wx.feels', { feels: Math.round(shown.feels ?? shown.temp) })}
                {res.source === 'cached' && ` (${t('status.cached')})`}
              </p>
            </div>

            <div className={`${TILE} p-3`}>
              <h3 className="mb-2 text-sm font-semibold text-white">{t('wx.week')}</h3>
              <ol className="grid grid-cols-7 gap-1">
                {w.days.map((d) => (
                  <li key={d.date} className={`${TILE} py-2 text-center`}>
                    <p className="text-[10px] text-emerald-100/60">{date(d.date)}</p>
                    <span title={t(`wx.${d.sky}`)} className="mx-auto my-1.5 block h-3 w-3 rounded-full" style={{ background: TINT[d.sky] }} />
                    <p className="text-sm font-semibold text-white">{Math.round(d.max)}°</p>
                    <p className="text-[10px] text-sky-300">{Math.round(d.mm)}mm</p>
                  </li>
                ))}
              </ol>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                {[['sunrise', today.sunrise], ['sunset', today.sunset], ['daylight', light && `${Math.floor(light / 60)}h ${light % 60}m`]].map(([k, v]) => (
                  <div key={k}>
                    <p className="text-[11px] text-emerald-100/50">{t(`wx.${k}`)}</p>
                    <p className="text-lg font-semibold text-white">{v || '—'}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className={`${TILE} p-3`}>
              <div className="relative flex items-center justify-center gap-2">
                <div aria-hidden="true" className="glass-tile pointer-events-none absolute inset-x-8 top-16 h-8 rounded-lg" />
                <TimeWheel count={24} value={hh} label={t('wx.hourLabel')} onChange={(h) => setPicked(h * 60 + mm)} />
                <span className="text-3xl font-semibold text-white">:</span>
                <TimeWheel count={60} value={mm} label={t('wx.minuteLabel')} onChange={(m) => setPicked(hh * 60 + m)} />
              </div>
              <button type="button" onClick={() => setPicked(null)} disabled={picked == null} className="glass-tile mx-auto mt-2 block rounded-full px-4 py-1 text-xs font-semibold text-emerald-200 transition disabled:opacity-40">
                {t('wx.reset')}
              </button>
            </div>
          </div>

          <div className="min-w-0 space-y-3">
            <h3 className="text-sm font-semibold text-white">{t('wx.highlights')}</h3>
            <div className="grid grid-cols-2 gap-2">
              <div className={`${TILE} p-3`}>
                <p className="mb-2 text-[11px] text-emerald-100/60">{t('wx.rainChance')}</p>
                <Bars values={soon.map((h) => h.rain)} max={100} labels={soon.map((_, i) => String(hh + i).padStart(2, '0'))} />
                <p className="mt-1 text-lg font-semibold text-white">{at.rain ?? '—'}%</p>
              </div>
              <div className={`${TILE} p-3 text-center`}>
                <p className="text-left text-[11px] text-emerald-100/60">{t('wx.uv')}</p>
                <svg viewBox="0 0 100 58" className="mt-2 w-full" aria-hidden="true">
                  <path d="M8 52a42 42 0 0 1 84 0" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="7" strokeLinecap="round" />
                  <path d="M8 52a42 42 0 0 1 84 0" fill="none" stroke="#6ee7b7" strokeWidth="7" strokeLinecap="round" pathLength="11" strokeDasharray={`${Math.min(today.uv || 0, 11)} 11`} />
                </svg>
                <p className="-mt-3 text-lg font-semibold text-white">{Number.isFinite(today.uv) ? Math.round(today.uv) : '—'}</p>
                {Number.isFinite(today.uv) && <p className="text-xs text-emerald-100/60">{t(`wx.${UV.find(([top]) => Math.round(today.uv) < top)[1]}`)}</p>}
              </div>
              <div className={`${TILE} p-3`}>
                <p className="mb-2 text-[11px] text-emerald-100/60">{t('wx.wind')}</p>
                <Bars values={w.today.map((h) => h.wind)} max={Math.max(1, ...w.today.map((h) => h.wind || 0))} />
                <p className="mt-1 text-lg font-semibold text-white">{Math.round(shown.wind ?? 0)} <span className="text-xs font-normal">km/h</span></p>
              </div>
              <div className={`${TILE} flex flex-col p-3`}>
                <p className="text-[11px] text-emerald-100/60">{t('wx.humidity')}</p>
                <p className="mt-auto text-3xl font-semibold text-white">{shown.humidity}%</p>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full bg-sky-300" style={{ width: `${shown.humidity}%` }} /></div>
              </div>
            </div>
            <p className="text-sm font-semibold text-emerald-200">{t('wx.rainWeek', { mm: Math.round(rainWeek) })}</p>
            <Nearby place={place} onPick={onPick} />
          </div>
        </div>
      )}
      <a href="https://open-meteo.com/" target="_blank" rel="noreferrer" className="mt-3 block text-[11px] text-emerald-100/40 underline">Weather data by Open-Meteo.com</a>
    </Modal>
  );
}

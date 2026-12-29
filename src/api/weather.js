// Open-Meteo forecast: no key, CORS allowed, non-commercial use, data CC BY 4.0 (credit shown in the view).
export const weatherUrl = ({ lat, lon }) =>
  `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&timezone=Asia%2FColombo&forecast_days=7` +
  '&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,is_day' +
  '&hourly=apparent_temperature,relative_humidity_2m,wind_speed_10m,temperature_2m,precipitation_probability,weather_code,is_day' +
  '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,sunrise,sunset,uv_index_max';

/** WMO weather code -> one of the five scenes. */
export function sky(code) {
  if (code >= 95) return 'storm';
  if (code >= 51) return 'rain';
  if (code >= 45) return 'fog';
  if (code >= 2) return 'cloud';
  return 'clear';
}

export function normalizeWeather(json) {
  const c = json?.current;
  const h = json?.hourly;
  const d = json?.daily;
  if (!Number.isFinite(c?.temperature_2m) || !h?.time || !d?.time) return null;
  const from = Math.max(0, h.time.findIndex((t) => t.slice(0, 13) === String(c.time).slice(0, 13)));
  return {
    now: {
      temp: c.temperature_2m, feels: c.apparent_temperature, humidity: c.relative_humidity_2m,
      wind: c.wind_speed_10m, sky: sky(c.weather_code), night: c.is_day === 0,
    },
    hours: h.time.slice(from, from + 24).map((time, i) => ({
      time: time.slice(11, 16), temp: h.temperature_2m[from + i], rain: h.precipitation_probability?.[from + i],
      wind: h.wind_speed_10m?.[from + i], sky: sky(h.weather_code[from + i]), night: h.is_day?.[from + i] === 0,
    })),
    // Today, 00:00 to 23:00, for the time wheel.
    today: h.time.slice(0, 24).map((time, i) => ({
      temp: h.temperature_2m[i], feels: h.apparent_temperature?.[i], humidity: h.relative_humidity_2m?.[i],
      wind: h.wind_speed_10m?.[i], rain: h.precipitation_probability?.[i], sky: sky(h.weather_code[i]),
    })),
    days: d.time.map((date, i) => ({
      date, sky: sky(d.weather_code[i]), max: d.temperature_2m_max[i], min: d.temperature_2m_min[i], mm: d.precipitation_sum[i],
      sunrise: d.sunrise?.[i]?.slice(11, 16), sunset: d.sunset?.[i]?.slice(11, 16), uv: d.uv_index_max?.[i],
    })),
  };
}

/** One request for several places: Open-Meteo takes comma-separated coordinates and answers with an array. */
export const nearbyUrl = (places) =>
  `https://api.open-meteo.com/v1/forecast?latitude=${places.map((p) => p.lat)}&longitude=${places.map((p) => p.lon)}` +
  '&timezone=Asia%2FColombo&current=temperature_2m,weather_code';

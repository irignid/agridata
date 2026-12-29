import { describe, expect, it } from 'vitest';
import { normalizeWeather, sky } from './weather';

describe('weather', () => {
  it('maps WMO codes to scenes', () => {
    expect([0, 3, 45, 61, 95].map(sky)).toEqual(['clear', 'cloud', 'fog', 'rain', 'storm']);
  });
  it('starts the hourly strip at the current hour and rejects bad shapes', () => {
    const w = normalizeWeather({
      current: { time: '2026-12-29T14:15', temperature_2m: 29, weather_code: 2, is_day: 1 },
      hourly: { time: ['2026-12-29T13:00', '2026-12-29T14:00'], temperature_2m: [28, 29], weather_code: [0, 61] },
      daily: { time: ['2026-12-29'], weather_code: [61], temperature_2m_max: [30], temperature_2m_min: [23], precipitation_sum: [4] },
    });
    expect(w.hours).toHaveLength(1);
    expect(w.hours[0]).toMatchObject({ time: '14:00', sky: 'rain' });
    expect(normalizeWeather({})).toBeNull();
  });
});

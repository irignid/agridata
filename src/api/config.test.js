import { describe, expect, it } from 'vitest';
import { API_BASE, DATA_YEAR, ENDPOINTS, SEASON_ID } from './config';

describe('config defaults', () => {
  it('calls the same-origin /doa proxy by default, and reads no API key', async () => {
    expect(API_BASE).toBe('/doa');
    const mod = await import('./config');
    expect(Object.keys(mod).filter((k) => /KEY/i.test(k))).toEqual([]);
  });
  it('builds every season/year endpoint from one SEASON_ID and DATA_YEAR', () => {
    expect(SEASON_ID).toBe('7');
    expect(DATA_YEAR).toBe('2025');
    expect(ENDPOINTS.season).toMatch(/\/season\/7$/);
    expect(ENDPOINTS.vegetables).toMatch(/LOW_COUNTRY_VEGETABLES\/season\/7$/);
    expect(ENDPOINTS.paddyDistricts).toMatch(/cropId\/1\/year\/2025$/);
    expect(ENDPOINTS.seasons).toBe('/cropix/api/v1/geo-data/agriculture-seasons/all-seasons');
  });
});

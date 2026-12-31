import { describe, expect, it } from 'vitest';
import { DISTRICT_NAMES, MARKET_NAMES, PROVINCES, STRINGS } from './strings';
import { PRICE_MARKETS } from '../api/config';
import { makeI18n } from './index';
import { DISTRICTS } from '../data/districts';

const holes = (text) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');

describe('translations', () => {
  const keys = Object.keys(STRINGS.en);
  it('define every English key in Sinhala and Tamil, and nothing extra', () => {
    for (const lang of ['si', 'ta']) {
      expect(Object.keys(STRINGS[lang]).sort()).toEqual([...keys].sort());
    }
  });
  it('use the same {placeholders} as English in every language', () => {
    for (const lang of ['si', 'ta']) for (const k of keys) expect([lang, k, holes(STRINGS[lang][k])]).toEqual([lang, k, holes(STRINGS.en[k])]);
  });
  it('name all 24 districts and 9 provinces in both languages', () => {
    for (const lang of ['si', 'ta']) {
      for (const d of DISTRICTS) expect(DISTRICT_NAMES[lang][d.name], `${lang} ${d.name}`).toBeTruthy();
      for (const p of new Set(DISTRICTS.map((d) => d.province))) expect(PROVINCES[lang][p], `${lang} ${p}`).toBeTruthy();
    }
  });
});

describe('makeI18n', () => {
  const si = makeI18n('si');
  it('fills placeholders and falls back to English for a missing key', () => {
    expect(makeI18n('en').t('hist.total', { year: 2024, ha: '1,240' })).toBe('2024: 1,240 ha');
    expect(si.t('panel.province', { name: 'x' })).toContain('x');
    expect(si.t('no.such.key')).toBe('no.such.key');
  });
  it('translates districts and common crops, and leaves unknown crops in English', () => {
    expect(si.district('Kandy')).toBe('මහනුවර');
    expect(si.crop('Big Onion')).toBe('ලොකු ලූණු');
    expect(si.crop('Not A Listed Crop')).toBe('Not A Listed Crop');
    expect(makeI18n('ta').stage('Completed')).toBe('நிறைவடைந்தது');
    expect(makeI18n('en').stage('Unheard Of')).toBe('Unheard Of');
  });
});

describe('market names and dates', () => {
  it('name every price market in all three languages', () => {
    for (const lang of ['en', 'si', 'ta']) for (const m of PRICE_MARKETS) expect(MARKET_NAMES[lang][m.id], `${lang} ${m.id}`).toBeTruthy();
  });
  it('translate markets and fall back to the id for an unknown one', () => {
    expect(makeI18n('si').market('kandy')).toBe('මහනුවර');
    expect(makeI18n('ta').market('kandy')).toBe('கண்டி');
    expect(makeI18n('en').market('nuwaraeliya')).toBe('Nuwara Eliya');
    expect(makeI18n('en').market('nowhere')).toBe('nowhere');
  });
  it('shorten an ISO date, and hand back what it cannot read', () => {
    expect(makeI18n('en').date('2026-12-22')).toBe('22 Dec');
    expect(makeI18n('en').date('not a date')).toBe('not a date');
  });
});

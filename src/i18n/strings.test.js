import { describe, expect, it } from 'vitest';
import { DISTRICT_NAMES, PROVINCES, STRINGS } from './strings';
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
    expect(si.crop('Dragon Fruit')).toBe('Dragon Fruit');
    expect(makeI18n('ta').stage('Completed')).toBe('நிறைவடைந்தது');
    expect(makeI18n('en').stage('Unheard Of')).toBe('Unheard Of');
  });
});

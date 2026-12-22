import { describe, expect, it } from 'vitest';
import { cropSlug, glutRisk, gapPercent, levelFor, perishabilityFor, shortageOpportunity } from './glutRisk';

// Hand-calculated examples (illustrative numbers, not DOA data).
describe('glutRisk worked examples', () => {
  it('carrot, perishable tag: 80', () => {
    const r = glutRisk({ targetHa: 1000, currentHa: 1400, nationalCurrentHa: 3111, perishability: 'perishable' });
    expect(r.score).toBeCloseTo(80, 5); // gap 0.8 x (0.6 x 1 + 0.4 x 1)
    expect(r.level).toBe('high');
  });
  it('carrot, moderate tag: 65.6', () => {
    const r = glutRisk({ targetHa: 1000, currentHa: 1400, nationalCurrentHa: 3111, perishability: 'moderate' });
    expect(r.score).toBeCloseTo(65.6, 5);
    expect(r.level).toBe('high');
  });
  it('big onion, storable: 43.2 (medium) despite the same 40% gap', () => {
    const r = glutRisk({ targetHa: 1000, currentHa: 1400, nationalCurrentHa: 4667, perishability: 'storable' });
    expect(r.score).toBeCloseTo(43.2, 2); // share 0.29998 -> 0.75
    expect(r.level).toBe('medium');
  });
  it('cabbage, moderate, barely over target: about 5 (low)', () => {
    const r = glutRisk({ targetHa: 500, currentHa: 520, nationalCurrentHa: 2600, perishability: 'moderate' });
    expect(r.score).toBeCloseTo(4.96, 5);
    expect(r.level).toBe('low');
  });
});

describe('edge cases', () => {
  it('scores 0 when under baseline, however perishable', () => {
    const r = glutRisk({ targetHa: 1000, currentHa: 600, nationalCurrentHa: 2000, perishability: 'perishable' });
    expect(r.score).toBe(0);
    expect(r.level).toBe('low');
  });
  it('returns no score without a usable baseline', () => {
    for (const targetHa of [null, undefined, 0, -5, NaN]) {
      const r = glutRisk({ targetHa, currentHa: 100, nationalCurrentHa: 500, perishability: 'moderate' });
      expect(r.score).toBeNull();
      expect(r.level).toBe('none');
      expect(r.parts).toBeNull();
    }
  });
  it('caps at 100 for extreme over-planting', () => {
    const r = glutRisk({ targetHa: 10, currentHa: 10000, nationalCurrentHa: 10000, perishability: 'perishable' });
    expect(r.score).toBeCloseTo(100, 5);
  });
  it('handles a zero national total without NaN', () => {
    const r = glutRisk({ targetHa: 100, currentHa: 150, nationalCurrentHa: 0, perishability: 'moderate' });
    expect(Number.isNaN(r.score)).toBe(false);
    expect(r.parts.concentrationShare).toBe(0);
  });
  it('keeps the raw gap alongside the score', () => {
    expect(glutRisk({ targetHa: 1000, currentHa: 1400, nationalCurrentHa: 3111, perishability: 'moderate' }).gapPct).toBeCloseTo(40, 5);
    expect(gapPercent(80, 100)).toBeCloseTo(-20, 5);
  });
});

describe('labels and shortage', () => {
  it('switches at 25 and 60', () => {
    expect(levelFor(24.99)).toBe('low');
    expect(levelFor(25)).toBe('medium');
    expect(levelFor(59.99)).toBe('medium');
    expect(levelFor(60)).toBe('high');
    expect(levelFor(null)).toBe('none');
  });
  it('shortage rises as a crop falls below baseline and is 0 when over', () => {
    expect(shortageOpportunity(-25)).toBeCloseTo(50, 5);
    expect(shortageOpportunity(-80)).toBe(100);
    expect(shortageOpportunity(30)).toBe(0);
    expect(shortageOpportunity(null)).toBeNull();
  });
});

describe('crop tags', () => {
  it('slugs DOA names', () => {
    expect(cropSlug('Big Onion')).toBe('big-onion');
    expect(cropSlug(' Soya  Bean ')).toBe('soya-bean');
    expect(cropSlug(null)).toBe('');
  });
  it('uses the tag and its form for known crops, matching the DOA spelling', () => {
    expect(perishabilityFor('Tomato')).toEqual({ perishability: 'perishable', form: 'fresh ripe fruit', assumed: false, needsReview: false });
    expect(perishabilityFor('Soya Bean').perishability).toBe('storable');
  });
  it('flags unknown crops as assumed and says what the guess is', () => {
    const r = perishabilityFor('Dragonfruit');
    expect(r).toMatchObject({ perishability: 'moderate', assumed: true });
    expect(r.form).toContain('default tag assumed');
  });
  it('flags the undifferentiated chilli tag for review and tags the forms separately', () => {
    expect(perishabilityFor('Chilli')).toMatchObject({ perishability: 'perishable', needsReview: true, assumed: false });
    expect(perishabilityFor('chilli-dried').perishability).toBe('storable');
  });
});

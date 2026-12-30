import { describe, expect, it } from 'vitest';
import { plantPicks } from './plantPicks';

const crop = (id, gapPct, perishability = 'moderate', hasSeason = true) => ({ id, hasSeason, risk: { gapPct }, tag: { perishability } });

describe('plantPicks', () => {
  it('keeps only under-planted crops, biggest gap first', () => {
    const list = [crop('over', 12), crop('small', -5), crop('big', -20), crop('none', null), crop('old', -40, 'moderate', false)];
    expect(plantPicks(list).map((o) => o.id)).toEqual(['big', 'small']);
  });
  it('prefers the crop that keeps longer when gaps score the same', () => {
    expect(plantPicks([crop('a', -90, 'perishable'), crop('b', -90, 'storable')])[0].id).toBe('b');
  });
});

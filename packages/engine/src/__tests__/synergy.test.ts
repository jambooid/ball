import { describe, it, expect } from 'vitest';
import { RACE_SYNERGIES, CLASS_SYNERGIES, getSynergy } from '../data/synergies';

describe('RACE_SYNERGIES', () => {
  it('has 5 races', () => { expect(RACE_SYNERGIES.length).toBe(5); });
  it('each race has at least 2 thresholds', () => { RACE_SYNERGIES.forEach(s => expect(s.thresholds.length).toBeGreaterThanOrEqual(2)); });
  it('thresholds are in ascending count order', () => {
    RACE_SYNERGIES.forEach(s => { const c = s.thresholds.map(t => t.count); for (let i=1;i<c.length;i++) expect(c[i]).toBeGreaterThan(c[i-1]); });
  });
});

describe('CLASS_SYNERGIES', () => {
  it('has 6 classes', () => { expect(CLASS_SYNERGIES.length).toBe(6); });
  it('each class has at least 2 thresholds', () => { CLASS_SYNERGIES.forEach(s => expect(s.thresholds.length).toBeGreaterThanOrEqual(2)); });
});

describe('getSynergy', () => {
  it('finds Human race', () => { expect(getSynergy('race','Human')).toBeDefined(); });
  it('finds Warrior class', () => { expect(getSynergy('class','Warrior')).toBeDefined(); });
  it('returns undefined for unknown', () => { expect(getSynergy('race','X')).toBeUndefined(); });
});

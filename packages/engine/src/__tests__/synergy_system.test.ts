import { describe, it, expect } from 'vitest';
import { calculateSynergies } from '../systems/synergy';
import type { Unit } from '../types';

function unit(defId: string): Unit {
  return {
    id: defId, definitionId: defId, ownerId: 'p1', position: { q: 0, r: 0 },
    currentHp: 100, maxHp: 100, attackDamage: 20, armor: 5,
    attackSpeed: 1, attackRange: 1, mana: 0, maxMana: 100,
    starLevel: 1, jumpToBackline: false,
  };
}

describe('calculateSynergies', () => {
  it('empty board returns empty', () => {
    expect(calculateSynergies([])).toEqual([]);
  });

  it('activates at 2 Warriors', () => {
    const r = calculateSynergies([unit('human_warrior'), unit('orc_warrior')]);
    const w = r.find(s => s.name === 'Warrior');
    expect(w).toBeDefined();
    expect(w!.activeLevel).toBeGreaterThanOrEqual(1);
  });

  it('activates race synergy', () => {
    const r = calculateSynergies([unit('human_warrior'), unit('human_tank')]);
    expect(r.find(s => s.name === 'Human')).toBeDefined();
  });

  it('no activation below first threshold', () => {
    const r = calculateSynergies([unit('human_warrior')]);
    expect(r).toEqual([]);
  });

  it('higher tier at 4 units', () => {
    const units = [
      unit('human_warrior'), unit('human_archer'), unit('human_mage'), unit('human_healer'),
    ];
    const r = calculateSynergies(units);
    const human = r.find(s => s.name === 'Human');
    expect(human!.activeLevel).toBe(2);
  });
});

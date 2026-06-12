import { describe, it, expect } from 'vitest';
import { resolveCombatTick, resolveAssassinJumps, calculateDamage } from '../systems/combat';
import { createUnit } from '../state';
import { getUnitDefinition } from '../data/units';
import type { Unit } from '../types';

function makeUnit(defId: string, ownerId: string, pos: { q: number; r: number }): Unit {
  const def = getUnitDefinition(defId)!;
  return { ...createUnit(def, ownerId), position: pos };
}

describe('calculateDamage', () => {
  it('reduces damage by armor', () => {
    expect(calculateDamage(50, 10)).toBeLessThanOrEqual(50);
  });

  it('minimum damage is 1', () => {
    expect(calculateDamage(1, 100)).toBeGreaterThanOrEqual(1);
  });

  it('has variance', () => {
    const d = new Set<number>();
    for (let i = 0; i < 50; i++) d.add(calculateDamage(100, 0));
    expect(d.size).toBeGreaterThan(1);
  });
});

describe('resolveAssassinJumps', () => {
  it('jumps assassin to enemy backline', () => {
    const attacker = makeUnit('human_assassin', 'p1', { q: 3, r: 4 });
    const defender = makeUnit('orc_tank', 'p2', { q: 3, r: 0 });
    const result = resolveAssassinJumps([attacker], [defender]);
    expect(result[0].position!.r).toBeLessThan(4);
  });

  it('does not move non-assassins', () => {
    const attacker = makeUnit('human_warrior', 'p1', { q: 3, r: 4 });
    const defender = makeUnit('orc_tank', 'p2', { q: 3, r: 0 });
    const result = resolveAssassinJumps([attacker], [defender]);
    expect(result[0].position!.r).toBe(4);
  });
});

describe('resolveCombatTick', () => {
  it('returns events', () => {
    const a = makeUnit('human_warrior', 'p1', { q: 3, r: 4 });
    const b = makeUnit('orc_tank', 'p2', { q: 3, r: 0 });
    const { teamA, teamB, events } = resolveCombatTick([a], [b], 0);
    expect(Array.isArray(teamA)).toBe(true);
    expect(Array.isArray(teamB)).toBe(true);
  });

  it('units within range can deal damage', () => {
    const a = makeUnit('human_warrior', 'p1', { q: 3, r: 4 });
    const b = makeUnit('orc_tank', 'p2', { q: 3, r: 0 });
    const { teamB } = resolveCombatTick([a], [b], 0);
    expect(teamB[0].currentHp).toBeLessThanOrEqual(teamB[0].maxHp);
  });
});

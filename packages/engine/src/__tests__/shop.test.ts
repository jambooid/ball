import { describe, it, expect } from 'vitest';
import { generateShop, buyUnit, rerollShop, sellUnit, combineUnits } from '../systems/shop';
import { createUnit } from '../state';
import { getUnitDefinition } from '../data/units';
import type { Player, ShopSlot } from '../types';

function player(overrides: Partial<Player> = {}): Player {
  return {
    id: 'p1', name: 'Test', isHuman: true, hp: 100, gold: 10, level: 5,
    xp: 0, xpToLevel: 24, bench: [], board: [], synergies: [], status: 'alive',
    winStreak: 0, lossStreak: 0, lastOpponentId: null, ...overrides,
  };
}

describe('generateShop', () => {
  it('generates 5 slots', () => {
    expect(generateShop(player()).length).toBe(5);
  });

  it('all slots have unit and cost 1-5', () => {
    generateShop(player()).forEach(s => {
      expect(s.unit).toBeDefined();
      expect(s.cost).toBeGreaterThanOrEqual(1);
      expect(s.cost).toBeLessThanOrEqual(5);
    });
  });

  it('generates different shops on successive calls', () => {
    // Very unlikely to get the same shop twice with 30+ unit definitions
    const s1 = generateShop(player()).map(s => s.unit.definitionId).join(',');
    const s2 = generateShop(player()).map(s => s.unit.definitionId).join(',');
    expect(s1).not.toBe(s2);
  });
});

describe('buyUnit', () => {
  it('deducts gold and adds unit to bench', () => {
    const def = getUnitDefinition('human_warrior')!;
    const unit = createUnit(def, 'p1');
    const slot: ShopSlot = { unit, cost: 1, locked: false };
    const result = buyUnit(player({ gold: 3 }), [slot], 0);
    expect(result).not.toBeNull();
    expect(result!.player.gold).toBe(2);
    expect(result!.player.bench.length).toBe(1);
  });

  it('returns null when insufficient gold', () => {
    const def = getUnitDefinition('dragon_warrior')!;
    const unit = createUnit(def, 'p1');
    expect(buyUnit(player({ gold: 0 }), [{ unit, cost: 5, locked: false }], 0)).toBeNull();
  });

  it('returns null when bench full and no combine possible', () => {
    const def = getUnitDefinition('human_warrior')!;
    const unit = createUnit(def, 'p1');
    // 8 different units — no combine triggers
    const fullBench = Array.from({ length: 8 }, (_, i) => {
      const u = createUnit(def, 'p1');
      return { ...u, id: `diff_${i}`, definitionId: `diff_unit_${i}` };
    });
    expect(buyUnit(player({ bench: fullBench }), [{ unit, cost: 1, locked: false }], 0)).toBeNull();
  });

  it('succeeds when bench full but 3 copies combine into higher star', () => {
    const def = getUnitDefinition('human_warrior')!;
    const unit = createUnit(def, 'p1');
    // 8 identical units — adding the 9th triggers a 3→1 combine
    const fullBench = Array.from({ length: 8 }, (_, i) => ({ ...unit, id: `u${i}` }));
    const result = buyUnit(player({ bench: fullBench }), [{ unit, cost: 1, locked: false }], 0);
    expect(result).not.toBeNull();
    // After combine: 3 × 1★ → 1 × 2★, leaving 6 × 1★ + 1 × 2★ = 7 units on bench
    expect(result!.player.bench.length).toBe(7);
    expect(result!.player.bench.some(u => u.starLevel === 2)).toBe(true);
  });

  it('clears the purchased shop slot', () => {
    const def = getUnitDefinition('human_warrior')!;
    const unit = createUnit(def, 'p1');
    const result = buyUnit(player({ gold: 5 }), [{ unit, cost: 1, locked: false }], 0);
    expect(result!.shop[0]).toBeNull();
  });
});

describe('rerollShop', () => {
  it('costs 2 gold and returns new shop', () => {
    const result = rerollShop(player({ gold: 5 }));
    expect(result).not.toBeNull();
    expect(result!.player.gold).toBe(3);
    expect(result!.shop.length).toBe(5);
  });

  it('returns null when insufficient gold', () => {
    expect(rerollShop(player({ gold: 1 }))).toBeNull();
  });

  it('returns null when gold is exactly 1', () => {
    // Need at least 2 gold
    expect(rerollShop(player({ gold: 1 }))).toBeNull();
  });

  it('generates a fresh shop with different units', () => {
    const oldShop = generateShop(player()).map(s => s.unit.definitionId).join(',');
    const result = rerollShop(player({ gold: 5 }));
    const newShop = result!.shop.map(s => s.unit.definitionId).join(',');
    // Very unlikely to match
    expect(newShop).not.toBe(oldShop);
  });
});

describe('sellUnit', () => {
  it('returns gold and removes unit from bench', () => {
    const def = getUnitDefinition('human_warrior')!;
    const p = player({ gold: 5, bench: [createUnit(def, 'p1')] });
    const result = sellUnit(p, p.bench[0].id);
    expect(result.gold).toBe(6);
    expect(result.bench.length).toBe(0);
  });

  it('removes unit from board if present there', () => {
    const def = getUnitDefinition('human_warrior')!;
    const u = createUnit(def, 'p1');
    const p = player({ gold: 5, bench: [], board: [u] });
    const result = sellUnit(p, u.id);
    expect(result.gold).toBe(6);
    expect(result.board.length).toBe(0);
  });

  it('returns 1 gold for a 1-star cost-1 unit', () => {
    const def = getUnitDefinition('human_warrior')!;
    const p = player({ gold: 5, bench: [createUnit(def, 'p1', 1)] });
    const result = sellUnit(p, p.bench[0].id);
    expect(result.gold).toBe(6);
  });

  it('returns more gold for higher star level', () => {
    const def = getUnitDefinition('human_warrior')!;
    const p = player({ gold: 5, bench: [createUnit(def, 'p1', 2)] });
    const result = sellUnit(p, p.bench[0].id);
    // 2-star: 1 base + 1 star bonus = 2 gold refund
    expect(result.gold).toBe(7);
  });

  it('returns player unchanged if unit not found', () => {
    const def = getUnitDefinition('human_warrior')!;
    const p = player({ gold: 5, bench: [createUnit(def, 'p1')] });
    const result = sellUnit(p, 'nonexistent');
    expect(result).toBe(p);
  });
});

describe('combineUnits', () => {
  it('combines 3 copies into next star level', () => {
    const def = getUnitDefinition('human_warrior')!;
    const units = [createUnit(def, 'p1'), createUnit(def, 'p1'), createUnit(def, 'p1')];
    const { units: result, upgraded } = combineUnits(units);
    expect(upgraded).toBe(true);
    expect(result.length).toBe(1);
    expect(result[0].starLevel).toBe(2);
  });

  it('does not combine less than 3', () => {
    const def = getUnitDefinition('human_warrior')!;
    const { upgraded } = combineUnits([createUnit(def, 'p1'), createUnit(def, 'p1')]);
    expect(upgraded).toBe(false);
  });

  it('combines 3 copies at star 2 into star 3', () => {
    const def = getUnitDefinition('human_warrior')!;
    const units = [
      createUnit(def, 'p1', 2),
      createUnit(def, 'p1', 2),
      createUnit(def, 'p1', 2),
    ];
    const { units: result, upgraded } = combineUnits(units);
    expect(upgraded).toBe(true);
    expect(result.length).toBe(1);
    expect(result[0].starLevel).toBe(3);
  });

  it('does not combine different units', () => {
    const def1 = getUnitDefinition('human_warrior')!;
    const def2 = getUnitDefinition('human_archer')!;
    const units = [
      createUnit(def1, 'p1'),
      createUnit(def1, 'p1'),
      createUnit(def2, 'p1'),
    ];
    const { upgraded } = combineUnits(units);
    expect(upgraded).toBe(false);
  });

  it('keeps non-matching units in result', () => {
    const def1 = getUnitDefinition('human_warrior')!;
    const def2 = getUnitDefinition('human_archer')!;
    const units = [
      createUnit(def1, 'p1'),
      createUnit(def1, 'p1'),
      createUnit(def1, 'p1'),
      createUnit(def2, 'p1'),
    ];
    const { units: result, upgraded } = combineUnits(units);
    expect(upgraded).toBe(true);
    expect(result.length).toBe(2);
  });
});

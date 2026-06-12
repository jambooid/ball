import { describe, it, expect } from 'vitest';
import { aiTakeTurn, getAiWeights, scoreShopUnit } from '../systems/ai';
import type { Player, AiPersona } from '../types';
import { createUnit } from '../state';
import { getUnitDefinition } from '../data/units';

function p(persona: AiPersona = 'balanced'): Player {
  return {
    id: 'ai', name: 'AI', isHuman: false, hp: 100, gold: 10,
    level: 5, xp: 0, xpToLevel: 24, bench: [], board: [], synergies: [],
    status: 'alive', persona, winStreak: 0, lossStreak: 0, lastOpponentId: null,
  };
}

describe('getAiWeights', () => {
  it('returns distinct configs per persona', () => {
    const agg = getAiWeights('aggressive');
    const eco = getAiWeights('economy');
    expect(agg.levelWeight).toBeGreaterThan(eco.levelWeight);
    expect(eco.economyWeight).toBeGreaterThan(agg.economyWeight);
    expect(getAiWeights('synergy_hunter').synergyWeight).toBeGreaterThan(agg.synergyWeight);
  });
});

describe('scoreShopUnit', () => {
  it('scores higher for matching synergies', () => {
    const player = p();
    const def = getUnitDefinition('human_warrior')!;
    const unit = createUnit(def, player.id);
    const boardHuman = createUnit(getUnitDefinition('human_archer')!, player.id);
    const scoreWithSynergy = scoreShopUnit(unit, { ...player, board: [boardHuman] });
    expect(scoreWithSynergy).toBeGreaterThan(0);
  });

  it('scores higher for pairs', () => {
    const player = p();
    const def = getUnitDefinition('human_warrior')!;
    const unit = createUnit(def, player.id);
    const benchCopy = createUnit(def, player.id);
    const scoreWithPair = scoreShopUnit(unit, { ...player, bench: [benchCopy] });
    expect(scoreWithPair).toBeGreaterThan(0);
  });
});

describe('aiTakeTurn', () => {
  it('does not crash with 0 gold', () => {
    const result = aiTakeTurn({ ...p(), gold: 0 });
    expect(result.gold).toBe(0);
  });

  it('places units on board up to level capacity', () => {
    const def = getUnitDefinition('human_warrior')!;
    const player = p();
    const result = aiTakeTurn({ ...player, bench: [createUnit(def, 'ai'), createUnit(def, 'ai')] });
    expect(result.board.length).toBeGreaterThan(0);
  });
});

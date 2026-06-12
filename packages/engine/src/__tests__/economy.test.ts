import { describe, it, expect } from 'vitest';
import { calculateIncome, calculateInterest, getStreakBonus, applyEconomy } from '../systems/economy';
import type { Player } from '../types';

const player: Player = {
  id: 'p1', name: 'Test', isHuman: true, hp: 100, gold: 30, level: 5,
  xp: 0, xpToLevel: 24, bench: [], board: [], synergies: [], status: 'alive',
  winStreak: 0, lossStreak: 0, lastOpponentId: null,
};

describe('calculateInterest', () => {
  it('10% of gold floored', () => { expect(calculateInterest(10)).toBe(1); expect(calculateInterest(25)).toBe(2); });
  it('caps at 5', () => { expect(calculateInterest(60)).toBe(5); expect(calculateInterest(100)).toBe(5); });
  it('0 for under 10', () => { expect(calculateInterest(9)).toBe(0); });
});

describe('getStreakBonus', () => {
  it('1 for 2-3', () => { expect(getStreakBonus(2)).toBe(1); expect(getStreakBonus(3)).toBe(1); });
  it('2 for 4-6', () => { expect(getStreakBonus(4)).toBe(2); });
  it('3 for 7+', () => { expect(getStreakBonus(7)).toBe(3); });
  it('0 for <2', () => { expect(getStreakBonus(0)).toBe(0); expect(getStreakBonus(1)).toBe(0); });
});

describe('calculateIncome', () => {
  it('base 5', () => { expect(calculateIncome({...player, gold:9}, false)).toBe(5); });
  it('adds interest', () => { expect(calculateIncome({...player, gold:30}, false)).toBe(8); });
  it('adds win streak', () => { expect(calculateIncome({...player, winStreak:5}, false)).toBe(10); });
  it('adds win bonus', () => { expect(calculateIncome({...player, gold:9}, true)).toBe(6); });
});

describe('applyEconomy', () => {
  it('adds income to gold', () => {
    const p = {...player, gold: 10};
    const result = applyEconomy(p, true, 0);
    expect(result.gold).toBeGreaterThan(10);
  });
  it('adds 1 XP', () => {
    const result = applyEconomy(player, true);
    expect(result.xp).toBe(1);
  });
  it('levels up when XP reaches threshold', () => {
    const p = {...player, xp: 23, xpToLevel: 24};
    const result = applyEconomy(p, true);
    expect(result.level).toBe(6);
  });
  it('adds creep gold drop', () => {
    const p = {...player, gold: 10};
    const result = applyEconomy(p, false, 3);
    expect(result.gold).toBe(10 + 5 + 1 + 3);
  });
});

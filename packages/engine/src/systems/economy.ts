import type { Player } from '../types';

/**
 * Calculate interest from gold — 10% of current gold, floored, capped at 5.
 * Only gold >= 10 earns interest.
 */
export function calculateInterest(gold: number): number {
  if (gold < 10) return 0;
  return Math.min(Math.floor(gold / 10), 5);
}

/**
 * Return streak bonus gold based on consecutive wins or losses.
 *  2–3 streak → 1g, 4–6 → 2g, 7+ → 3g, <2 → 0g.
 */
export function getStreakBonus(streak: number): number {
  if (streak >= 7) return 3;
  if (streak >= 4) return 2;
  if (streak >= 2) return 1;
  return 0;
}

/**
 * Calculate a player's income for a single round.
 * income = base 5 + interest + streak bonus + 1g win bonus (if they won the battle).
 */
export function calculateIncome(player: Player, wonBattle: boolean): number {
  const base = 5;
  const interest = calculateInterest(player.gold);
  const streakBonus = getStreakBonus(
    Math.max(player.winStreak, player.lossStreak),
  );
  const winBonus = wonBattle ? 1 : 0;
  return base + interest + streakBonus + winBonus;
}

/** Experience points needed per level after the initial one. */
const XP_PER_LEVEL: number[] = [4, 8, 12, 18, 24, 30, 36, 44, 52];

/**
 * Apply end-of-round economy: add gold income (+ optional creep gold drops),
 * grant 1 XP, and handle level-up if the XP threshold is reached.
 * Returns a new player object (shallow copy).
 */
export function applyEconomy(
  player: Player,
  wonBattle: boolean,
  creepGoldDrop = 0,
): Player {
  const income = calculateIncome(player, wonBattle);
  let { gold, xp, level, xpToLevel } = player;

  gold += income + creepGoldDrop;
  xp += 1;

  // Level-up loop — carry over excess XP
  while (xp >= xpToLevel) {
    xp -= xpToLevel;
    level += 1;
    xpToLevel = XP_PER_LEVEL[Math.min(level - 1, XP_PER_LEVEL.length - 1)];
  }

  return { ...player, gold, xp, level, xpToLevel };
}

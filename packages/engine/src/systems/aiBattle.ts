import type { Player } from '../types';
import { calculateIncome } from './economy';
import { getUnitDefinition } from '../data/units';

/**
 * Pair up all alive players for combat. Returns pairs [p1, p2][].
 * If odd number, one player gets a bye (null opponent).
 */
export function pairPlayers(players: Player[]): [Player, Player | null][] {
  const alive = players.filter(p => p.status === 'alive');
  // Shuffle
  const shuffled = [...alive].sort(() => Math.random() - 0.5);
  const pairs: [Player, Player | null][] = [];
  for (let i = 0; i < shuffled.length; i += 2) {
    pairs.push([shuffled[i], shuffled[i + 1] ?? null]);
  }
  return pairs;
}

/**
 * Select a human opponent, preferring players not recently fought.
 */
export function selectHumanOpponent(
  human: Player,
  allPlayers: Player[],
): Player | null {
  const alive = allPlayers.filter(
    p => !p.isHuman && p.status === 'alive' && p.id !== human.lastOpponentId,
  );
  // Prefer someone we haven't fought recently
  if (alive.length > 0) {
    return alive[Math.floor(Math.random() * alive.length)];
  }
  // Fallback: any alive non-human
  const anyAlive = allPlayers.filter(
    p => !p.isHuman && p.status === 'alive',
  );
  if (anyAlive.length > 0) {
    return anyAlive[Math.floor(Math.random() * anyAlive.length)];
  }
  return null;
}

/**
 * Calculate a simple board power score for AI-vs-AI resolution.
 * Power = sum of each unit's (currentHp * 0.5 + attackDamage * 2 + armor * 1.5) * starLevel
 */
function calculateBoardPower(units: Player['board']): number {
  let power = 0;
  for (const u of units) {
    if (u.currentHp <= 0) continue;
    const def = getUnitDefinition(u.definitionId);
    const tier = def?.cost ?? 1;
    const starMult = u.starLevel; // 1★=1x, 2★=2x, 3★=3x
    power += (u.currentHp * 0.5 + u.attackDamage * 2 + u.armor * 1.5 + tier * 10) * starMult;
  }
  return power;
}

export interface AiBattleResult {
  winnerId: string;
  loserId: string;
  winnerHpLoss: number;
  loserHpLoss: number;
  winner: Player;
  loser: Player;
}

/**
 * Resolve a single AI-vs-AI battle instantly based on board power.
 * Returns updated winner and loser players with HP damage + economy applied.
 */
export function resolveAiVsAiBattle(
  playerA: Player,
  playerB: Player,
): AiBattleResult {
  const powerA = calculateBoardPower(playerA.board);
  const powerB = calculateBoardPower(playerB.board);

  // Add randomness (±20%)
  const rollA = powerA * (0.8 + Math.random() * 0.4);
  const rollB = powerB * (0.8 + Math.random() * 0.4);

  let winner: Player;
  let loser: Player;

  if (rollA >= rollB) {
    winner = playerA;
    loser = playerB;
  } else {
    winner = playerB;
    loser = playerA;
  }

  // Calculate surviving units (winner loses ~30% of their board, minimum 1 survivor)
  const winnerBoardSize = winner.board.filter(u => u.currentHp > 0).length;
  const survivingUnits = Math.max(1, Math.floor(winnerBoardSize * 0.7));

  // Damage = surviving units + 1
  const loserDmg = survivingUnits + 1;
  const loserNewHp = Math.max(0, loser.hp - loserDmg);

  // Winner takes some damage too (~15% of their board as HP loss)
  const winnerDmg = Math.max(1, Math.floor(survivingUnits * 0.4));
  const winnerNewHp = Math.max(0, winner.hp - winnerDmg);

  // Apply economy
  const winnerEco = {
    ...winner,
    hp: winnerNewHp,
    status: winnerNewHp <= 0 ? 'eliminated' as const : winner.status,
    gold: winner.gold + calculateIncome(winner, true),
    winStreak: winner.winStreak + 1,
    lossStreak: 0,
  };

  const loserEco = {
    ...loser,
    hp: loserNewHp,
    status: loserNewHp <= 0 ? 'eliminated' as const : loser.status,
    gold: loser.gold + calculateIncome(loser, false),
    lossStreak: loser.lossStreak + 1,
    winStreak: 0,
    lastOpponentId: winner.id,
  };

  return {
    winnerId: winner.id,
    loserId: loser.id,
    winnerHpLoss: winner.hp - winnerNewHp,
    loserHpLoss: loserDmg,
    winner: { ...winnerEco, lastOpponentId: loser.id },
    loser: loserEco,
  };
}

import type { Player, ShopSlot, Unit } from '../types';
import type { UnitDefinition } from '../types';
import { createUnit } from '../state';
import { getUnitsByCost, getUnitDefinition } from '../data/units';

// ─── Cost Distribution by Player Level ─────────────────

/**
 * Maps player level to an array of possible shop slot costs.
 * The costs array is used to randomly pick a cost for each shop slot.
 */
const LEVEL_COST_DISTRIBUTION: Record<number, number[]> = {
  1: [1, 1, 1, 2],
  2: [1, 1, 2, 2],
  3: [1, 1, 2, 2, 3],
  4: [1, 2, 2, 3, 3],
  5: [2, 2, 3, 3, 4],
  6: [2, 2, 3, 3, 4],
  7: [2, 3, 3, 4, 4, 5],
  8: [2, 3, 3, 4, 4, 5],
  9: [3, 3, 4, 4, 5],
};

/** Maximum bench size */
const MAX_BENCH_SIZE = 8;

/** Gold cost to reroll the shop */
const REROLL_COST = 2;

// ─── Random helpers ────────────────────────────────────

function pickRandom<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

// ─── Shop Generation ───────────────────────────────────

/**
 * Generate a shop of 5 slots based on the player's level.
 * Each slot's cost is randomly selected from the level-appropriate distribution,
 * and a random unit of that cost tier is created.
 */
export function generateShop(player: Player): ShopSlot[] {
  const distribution = LEVEL_COST_DISTRIBUTION[player.level] ?? LEVEL_COST_DISTRIBUTION[1];
  const slots: ShopSlot[] = [];

  for (let i = 0; i < 5; i++) {
    const cost = pickRandom(distribution);
    const pool = getUnitsByCost(cost);
    const def = pickRandom(pool);
    const unit = createUnit(def, player.id);
    slots.push({ unit, cost, locked: false });
  }

  return slots;
}

// ─── Buy Unit ──────────────────────────────────────────

export interface BuyResult {
  player: Player;
  shop: (ShopSlot | null)[];
}

/**
 * Purchase a unit from a shop slot.
 * Returns null if the purchase is invalid (insufficient gold, bench full, slot out of bounds).
 * On success, deducts gold from the player, adds the unit to the bench,
 * and clears the shop slot (sets it to null).
 */
export function buyUnit(
  player: Player,
  shop: ShopSlot[],
  slotIndex: number,
): BuyResult | null {
  if (slotIndex < 0 || slotIndex >= shop.length) return null;

  const slot = shop[slotIndex];
  if (!slot || slot.locked) return null;

  if (player.gold < slot.cost) return null;
  // Allow purchase if bench has room OR the new unit would complete a 3-copy combine
  const preCombineBench = [...player.bench, slot.unit];
  const { units: combinedBench, upgraded } = combineUnits(preCombineBench);
  // If no upgrade happened and bench was already full, reject
  if (!upgraded && player.bench.length >= MAX_BENCH_SIZE) return null;

  const updatedPlayer: Player = {
    ...player,
    gold: player.gold - slot.cost,
    bench: combinedBench,
  };

  const updatedShop: (ShopSlot | null)[] = [...shop];
  updatedShop[slotIndex] = null;

  return { player: updatedPlayer, shop: updatedShop };
}

// ─── Reroll Shop ───────────────────────────────────────

export interface RerollResult {
  player: Player;
  shop: ShopSlot[];
}

/**
 * Reroll the shop for 2 gold.
 * Returns null if the player cannot afford the cost.
 * On success, generates a new shop and deducts 2 gold.
 */
export function rerollShop(player: Player): RerollResult | null {
  if (player.gold < REROLL_COST) return null;

  const updatedPlayer: Player = {
    ...player,
    gold: player.gold - REROLL_COST,
  };

  const newShop = generateShop(updatedPlayer);

  return { player: updatedPlayer, shop: newShop };
}

// ─── Sell Unit ─────────────────────────────────────────

/**
 * Calculate the sell/refund price of a unit.
 * Base refund equals the unit's definition cost.
 * Star level multiplier: 1★ = 1x, 2★ = 2x, 3★ = 3x.
 * (A 2★ unit costs the equivalent of 3 tier-1 copies, but refunds at 2x the base cost.)
 */
function getSellPrice(unit: Unit): number {
  const def = getUnitDefinition(unit.definitionId);
  if (!def) return 1;
  // Base cost × star level (1★ = cost, 2★ = 2×cost, 3★ = 3×cost)
  return def.cost * unit.starLevel;
}

/**
 * Sell a unit from the player's bench or board.
 * Returns a new Player with the gold refund added and the unit removed.
 * If the unit is not found, returns the player unchanged.
 */
export function sellUnit(player: Player, unitId: string): Player {
  // Check bench first
  const benchIndex = player.bench.findIndex(u => u.id === unitId);
  if (benchIndex !== -1) {
    const unit = player.bench[benchIndex];
    const refund = getSellPrice(unit);
    return {
      ...player,
      gold: player.gold + refund,
      bench: player.bench.filter(u => u.id !== unitId),
    };
  }

  // Check board
  const boardIndex = player.board.findIndex(u => u.id === unitId);
  if (boardIndex !== -1) {
    const unit = player.board[boardIndex];
    const refund = getSellPrice(unit);
    return {
      ...player,
      gold: player.gold + refund,
      board: player.board.filter(u => u.id !== unitId),
    };
  }

  // Not found — return unchanged
  return player;
}

// ─── Combine Units ─────────────────────────────────────

export interface CombineResult {
  units: Unit[];
  upgraded: boolean;
}

/**
 * Check the bench for three copies of the same unit definition at the same
 * star level and combine them into one unit of the next star level.
 *
 * Returns the updated unit array and a flag indicating whether an upgrade occurred.
 * If an upgrade happened, the three copies are replaced by one upgraded unit.
 */
export function combineUnits(units: Unit[]): CombineResult {
  // Group units by (definitionId, starLevel)
  const groups = new Map<string, Unit[]>();

  for (const unit of units) {
    const key = `${unit.definitionId}_${unit.starLevel}`;
    const group = groups.get(key);
    if (group) {
      group.push(unit);
    } else {
      groups.set(key, [unit]);
    }
  }

  let upgraded = false;
  const result: Unit[] = [];

  for (const group of groups.values()) {
    if (group.length >= 3 && group[0].starLevel < 3) {
      // Take 3 copies, keep the rest
      const [a, b, c, ...remainder] = group;

      // Create the upgraded unit with correct stat multiplier (2★=2x, 3★=4x)
      const newStar = (a.starLevel + 1) as 1 | 2 | 3;
      const multiplier = 2 ** (newStar - 1);
      const baseDef = getUnitDefinition(a.definitionId);
      const baseHp = baseDef?.baseHp ?? a.maxHp;
      const baseAtk = baseDef?.baseAttack ?? a.attackDamage;
      const upgradedUnit: Unit = {
        ...a,
        currentHp: baseHp * multiplier,
        maxHp: baseHp * multiplier,
        attackDamage: baseAtk * multiplier,
        starLevel: newStar,
      };

      result.push(upgradedUnit);
      result.push(...remainder);
      upgraded = true;
    } else {
      result.push(...group);
    }
  }

  return { units: result, upgraded };
}


import type { Player, AiPersona, AiWeights } from '../types';
import type { ShopSlot, Unit } from '../types';
import { generateShop, buyUnit, sellUnit } from './shop';
import { getUnitDefinition } from '../data/units';
import { getLevelXpRequirement } from '../state';

// ─── AI Weights by Persona ──────────────────────────────

/**
 * Return stat weights for each AI persona.
 * These weights influence decision-making during the AI turn.
 */
export function getAiWeights(persona: AiPersona): AiWeights {
  switch (persona) {
    case 'aggressive':
      return {
        buyThreshold: 3,
        levelWeight: 0.35,
        rerollWeight: 0.25,
        economyWeight: 0.15,
        synergyWeight: 0.7,
        positioningAggression: 0.8,
      };
    case 'economy':
      return {
        buyThreshold: 2,
        levelWeight: 0.15,
        rerollWeight: 0.1,
        economyWeight: 0.55,
        synergyWeight: 0.4,
        positioningAggression: 0.3,
      };
    case 'synergy_hunter':
      return {
        buyThreshold: 3,
        levelWeight: 0.2,
        rerollWeight: 0.3,
        economyWeight: 0.25,
        synergyWeight: 0.95,
        positioningAggression: 0.5,
      };
    case 'flexible':
      return {
        buyThreshold: 3,
        levelWeight: 0.3,
        rerollWeight: 0.25,
        economyWeight: 0.25,
        synergyWeight: 0.55,
        positioningAggression: 0.6,
      };
    case 'balanced':
    default:
      return {
        buyThreshold: 3,
        levelWeight: 0.25,
        rerollWeight: 0.2,
        economyWeight: 0.35,
        synergyWeight: 0.6,
        positioningAggression: 0.5,
      };
  }
}

// ─── Unit Scoring for Shop Decisions ────────────────────

/**
 * Check if a unit shares a race or class with any unit already owned.
 * Returns the number of matches found.
 */
function countSynergyMatches(unit: Unit, existingUnits: Unit[]): number {
  const def = getUnitDefinition(unit.definitionId);
  if (!def) return 0;

  let matches = 0;
  for (const existing of existingUnits) {
    const existingDef = getUnitDefinition(existing.definitionId);
    if (!existingDef) continue;
    if (existingDef.race === def.race) matches += 1;
    if (existingDef.class === def.class) matches += 1;
  }
  return matches;
}

/**
 * Count how many units on bench+board share the same definitionId (pairs/triples).
 */
function countDefinitionMatches(unit: Unit, existingUnits: Unit[]): number {
  return existingUnits.filter(u => u.definitionId === unit.definitionId).length;
}

/**
 * Score a shop unit for purchase desirability.
 *
 * Scoring factors:
 *   - Race match on board/bench: +3 per match
 *   - Class match on board/bench: +3 per match
 *   - Pairs (same definitionId on bench): +4 per copy
 *   - Cost contributes: +2 per tier level (higher cost units are generally better)
 */
export function scoreShopUnit(unit: Unit, player: Player): number {
  const allUnits = [...player.board, ...player.bench];
  const def = getUnitDefinition(unit.definitionId);

  let score = 0;

  // Race/class synergy matches (+3 each)
  score += countSynergyMatches(unit, allUnits) * 3;

  // Pairs - copies of the same definition (+4 each)
  score += countDefinitionMatches(unit, player.bench) * 4;

  // Cost contribution (+2 per tier level)
  if (def) {
    score += def.cost * 2;
  }

  return score;
}

// ─── Board Placement ────────────────────────────────────

// For AI (top side): all units placed at rows 1-2 (close to midline row 3)
// Human units are at rows 4-5 (close to midline from bottom)
// This ensures distance ≤ 3 for combat
const FRONT_ROWS = [3, 3];
const BACK_ROWS = [3, 2];

const FRONT_CLASSES = new Set(['Warrior', 'Tank']);

/**
 * Auto-place units from bench to board.
 *
 * Strategy:
 *   - Place tanks/warriors in front rows (0-1)
 *   - Place all others in back rows (1-2)
 *   - Fill up to the player's level (board capacity = level)
 *   - Spread units across columns evenly
 */
function autoPlaceUnits(player: Player): Player {
  const capacity = player.level;
  const currentBoard = [...player.board];

  // If board already at capacity, nothing to do
  if (currentBoard.length >= capacity) return player;

  const remaining = [...player.bench];
  const newBoard: Unit[] = [...currentBoard];

  // Sort bench: front-line units first (Warrior, Tank), then others
  const frontUnits: Unit[] = [];
  const backUnits: Unit[] = [];

  for (const unit of remaining) {
    const def = getUnitDefinition(unit.definitionId);
    if (def && FRONT_CLASSES.has(def.class)) {
      frontUnits.push(unit);
    } else {
      backUnits.push(unit);
    }
  }

  const toPlace = [...frontUnits, ...backUnits];
  const needed = capacity - currentBoard.length;
  let placed = 0;

  for (let i = 0; i < toPlace.length && placed < needed; i++) {
    const unit = toPlace[i];
    const isFront = i < frontUnits.length;
    const row = isFront ? FRONT_ROWS[placed % FRONT_ROWS.length] : BACK_ROWS[placed % BACK_ROWS.length];
    const col = 1 + (placed % 5); // columns 1-5 for overlap with human placement
    newBoard.push({ ...unit, position: { q: col, r: row } });
    placed++;
  }

  // Units on bench that weren't placed stay on bench
  const placedIds = new Set(newBoard.map(u => u.id));
  const newBench = remaining.filter(u => !placedIds.has(u.id));

  return { ...player, board: newBoard, bench: newBench };
}

// ─── AI Turn ────────────────────────────────────────────

const MAX_BENCH_SIZE = 8;
const REROLL_COST = 2;

/**
 * Execute the full AI decision-making for a single preparation turn.
 *
 * Process:
 *   1. Generate a fresh shop for the player
 *   2. Score each shop unit and buy the best ones (if budget allows)
 *   3. Possibly level up (30% base chance, modified by weights)
 *   4. Possibly reroll (20% base chance, modified by weights)
 *   5. Auto-place units from bench onto board
 *   6. Sell weakest unit if bench exceeds max capacity (8)
 *
 * Returns the updated Player.
 */
export function aiTakeTurn(player: Player): Player {
  const persona = player.persona ?? 'balanced';
  const weights = getAiWeights(persona);

  const shop = generateShop(player);
  let currentPlayer = { ...player };
  let currentShop = [...shop];

  // 1. Score and buy best units
  const buyableSlots = currentShop
    .filter(s => s !== null && !s.locked)
    .map((slot, originalIndex) => ({ slot, originalIndex }));

  const scored = buyableSlots.map(({ slot, originalIndex }) => ({
    slot,
    originalIndex,
    score: scoreShopUnit(slot.unit, currentPlayer),
  }));

  // Sort by score descending, buy the best ones we can afford
  scored.sort((a, b) => b.score - a.score);

  for (const { originalIndex } of scored) {
    if (currentPlayer.gold <= 0) break;
    if (currentPlayer.bench.length >= MAX_BENCH_SIZE) break;

    // Only buy if we can afford it and have enough gold left for possible level/reroll
    const slot = currentShop[originalIndex];
    if (!slot || slot.locked) continue;
    if (currentPlayer.gold < slot.cost) continue;

    // Economy persona saves gold; others spend more freely
    const minGoldAfterBuy = weights.economyWeight > 0.4 ? 2 : 0;
    if (currentPlayer.gold - slot.cost < minGoldAfterBuy) continue;

    const result = buyUnit(currentPlayer, currentShop, originalIndex);
    if (result) {
      currentPlayer = result.player;
      currentShop = result.shop as ShopSlot[];
    }
  }

  // 2. Level up decision (30% base chance weighted by levelWeight)
  const levelUpChance = 0.3 * (1 + weights.levelWeight);
  if (Math.random() < levelUpChance && currentPlayer.xp < currentPlayer.xpToLevel) {
    const buyXpCost = 4;
    if (currentPlayer.gold >= buyXpCost) {
      let { level, xp, xpToLevel } = currentPlayer;
      xp += 4;
      while (xp >= xpToLevel && level < 10) {
        xp -= xpToLevel;
        level += 1;
        xpToLevel = getLevelXpRequirement(level);
      }
      currentPlayer = {
        ...currentPlayer,
        gold: currentPlayer.gold - buyXpCost,
        xp,
        level,
        xpToLevel,
      };
    }
  }

  // 3. Reroll decision (20% base chance weighted by rerollWeight, adjusted by remaining gold)
  const rerollChance = 0.2 * (1 + weights.rerollWeight);
  if (Math.random() < rerollChance && currentPlayer.gold >= REROLL_COST) {
    currentPlayer = {
      ...currentPlayer,
      gold: currentPlayer.gold - REROLL_COST,
    };
  }

  // 4. Auto-place units on board
  currentPlayer = autoPlaceUnits(currentPlayer);

  // 5. Sell weakest bench unit if over capacity
  while (currentPlayer.bench.length > MAX_BENCH_SIZE) {
    const bench = [...currentPlayer.bench];
    // Find weakest (lowest star level, then lowest definition cost)
    bench.sort((a, b) => {
      const defA = getUnitDefinition(a.definitionId);
      const defB = getUnitDefinition(b.definitionId);
      const costA = defA?.cost ?? 1;
      const costB = defB?.cost ?? 1;
      if (a.starLevel !== b.starLevel) return a.starLevel - b.starLevel;
      return costA - costB;
    });
    const weakest = bench[0];
    currentPlayer = sellUnit(currentPlayer, weakest.id);
  }

  return currentPlayer;
}

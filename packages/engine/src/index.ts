// @ball/engine — Autochess game engine

// ── Types ────────────────────────────────────────────
export type {
  HexCoord, Race, Class, Ability, AbilityEffect,
  UnitDefinition, Unit, Synergy, SynergyThreshold, SynergyEffect,
  ActiveSynergy, Player, PlayerStatus, ShopSlot,
  GameState, GamePhase, BattleEvent, GameAction,
  AiPersona, AiWeights,
} from './types';

// ── Hex ──────────────────────────────────────────────
export {
  hexNeighbors, hexDistance, isHexOnBoard,
  createBoardTiles, hexKey, hexEquals,
  hexesInRange, getPlayerSideHexes,
  BOARD_COLS, BOARD_ROWS,
} from './hex';

// ── State ─────────────────────────────────────────────
export {
  createInitialState, createUnit, applySynergyBonuses,
  getLevelXpRequirement, updatePlayer, updateUnit,
  addGold, spendGold, updatePlayers,
} from './state';

// ── State Machine ─────────────────────────────────────
export { transition, tick, isTransitionValid } from './stateMachine';

// ── Data ──────────────────────────────────────────────
export {
  UNIT_DEFINITIONS, getUnitDefinition,
  getUnitsByCost, getUnitsByRace, getUnitsByClass,
} from './data/units';
export { RACE_SYNERGIES, CLASS_SYNERGIES, getSynergy } from './data/synergies';

// ── Systems ──────────────────────────────────────────
export {
  calculateIncome, calculateInterest, getStreakBonus, applyEconomy,
} from './systems/economy';
export { calculateSynergies } from './systems/synergy';
export {
  resolveCombatTick, resolveAssassinJumps, calculateDamage,
  moveUnitsTowardEnemy,
} from './systems/combat';
export {
  generateShop, buyUnit, rerollShop, sellUnit, combineUnits,
} from './systems/shop';
export { aiTakeTurn, getAiWeights, scoreShopUnit } from './systems/ai';
export {
  pairPlayers, selectHumanOpponent, resolveAiVsAiBattle,
} from './systems/aiBattle';

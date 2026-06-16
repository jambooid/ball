// ─── Hex ────────────────────────────────────────────
export interface HexCoord {
  q: number;
  r: number;
}

// ─── Identity ───────────────────────────────────────
export type Race = 'Human' | 'Elf' | 'Undead' | 'Orc' | 'Beast';
export type Class = 'Warrior' | 'Archer' | 'Healer' | 'Mage' | 'Assassin' | 'Tank';

// ─── Abilities ──────────────────────────────────────
export interface Ability {
  name: string;
  description: string;
  manaCost: number;
  type: 'targeted' | 'aoe' | 'self' | 'passive';
  effect: AbilityEffect;
}

export interface AbilityEffect {
  damageMultiplier?: number;
  healAmount?: number;
  stunDuration?: number;
  aoeRadius?: number;
  buffArmor?: number;
  buffAttack?: number;
  buffDuration?: number;
}

// ─── Unit Definition (static data) ──────────────────
export interface UnitDefinition {
  id: string;
  name: string;
  race: Race;
  class: Class;
  cost: 1 | 2 | 3 | 4 | 5;
  baseHp: number;
  baseAttack: number;
  attackSpeed: number;
  attackRange: number;
  baseArmor: number;
  ability?: Ability;
  jumpToBackline?: boolean;
  assetPath?: string;
}

// ─── Unit Instance (runtime) ────────────────────────
export interface Unit {
  id: string;
  definitionId: string;
  ownerId: string;
  position: HexCoord | null;
  currentHp: number;
  maxHp: number;
  attackDamage: number;
  armor: number;
  attackSpeed: number;
  attackRange: number;
  mana: number;
  maxMana: number;
  starLevel: 1 | 2 | 3;
  ability?: Ability;
  jumpToBackline: boolean;
  assetPath?: string;
  // Synergy-granted combat stats (percentage values, 0–100)
  dodgeChance: number;
  critChance: number;
  critDamageBonus: number;
  spellPowerBonus: number;
  attackSpeedBonus: number;
}

// ─── Synergies ──────────────────────────────────────
export interface SynergyThreshold {
  count: number;
  description: string;
  effect: SynergyEffect;
}

export interface SynergyEffect {
  attackBonus?: number;
  armorBonus?: number;
  hpBonus?: number;
  dodgeChance?: number;
  critChance?: number;
  critDamageBonus?: number;
  spellPowerBonus?: number;
  maxHpBonus?: number;
  attackSpeedBonus?: number;
}

export interface Synergy {
  type: 'race' | 'class';
  name: string;
  thresholds: SynergyThreshold[];
}

// ─── Player ─────────────────────────────────────────
export type PlayerStatus = 'alive' | 'eliminated';

export interface Player {
  id: string;
  name: string;
  isHuman: boolean;
  hp: number;
  gold: number;
  level: number;
  xp: number;
  xpToLevel: number;
  bench: Unit[];
  board: Unit[];
  synergies: ActiveSynergy[];
  status: PlayerStatus;
  persona?: AiPersona;
  winStreak: number;
  lossStreak: number;
  lastOpponentId: string | null;
}

export interface ActiveSynergy {
  type: 'race' | 'class';
  name: string;
  activeLevel: number;
  threshold: SynergyThreshold;
}

// ─── Shop ───────────────────────────────────────────
export interface ShopSlot {
  unit: Unit;
  cost: number;
  locked: boolean;
}

// ─── Game State ─────────────────────────────────────
export type GamePhase = 'LOBBY' | 'PREPARATION' | 'BATTLE' | 'RESULT' | 'GAME_OVER';

export interface BattleEvent {
  type: 'attack' | 'ability_cast' | 'death' | 'damage_dealt' | 'crit_damage' | 'dodge' | 'heal';
  sourceId?: string;
  sourceDefId?: string;
  targetId?: string;
  targetDefId?: string;
  value?: number;
  tick: number;
}

export interface GameState {
  phase: GamePhase;
  round: number;
  players: Player[];
  humanPlayerId: string;
  shop: ShopSlot[];
  globalTimer: number;
  battleEvents: BattleEvent[];
  battleTick: number;
  winner: string | null;
}

// ─── AI ─────────────────────────────────────────────
export type AiPersona = 'aggressive' | 'economy' | 'balanced' | 'synergy_hunter' | 'flexible';

export interface AiWeights {
  buyThreshold: number;
  levelWeight: number;
  rerollWeight: number;
  economyWeight: number;
  synergyWeight: number;
  positioningAggression: number;
}

// ─── Actions ────────────────────────────────────────
export type GameAction =
  | { type: 'START_GAME' }
  | { type: 'BUY_UNIT'; slotIndex: number }
  | { type: 'SELL_UNIT'; unitId: string }
  | { type: 'PLACE_UNIT'; unitId: string; position: HexCoord }
  | { type: 'MOVE_UNIT'; unitId: string; position: HexCoord }
  | { type: 'BENCH_UNIT'; unitId: string }
  | { type: 'REROLL_SHOP' }
  | { type: 'BUY_XP' }
  | { type: 'TICK'; delta: number }
  | { type: 'END_PREPARATION' };

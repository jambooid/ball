import type {
  GameState,
  Player,
  Unit,
  UnitDefinition,
  AiPersona,
  SynergyEffect,
} from './types';

// ─── XP Requirements ───────────────────────────────────

const XP_TABLE: Record<number, number> = {
  1: 4,
  2: 8,
  3: 12,
  4: 18,
  5: 24,
  6: 30,
  7: 36,
  8: 44,
  9: 52,
};

export function getLevelXpRequirement(level: number): number {
  return XP_TABLE[level] ?? 0;
}

// ─── Unit ID Counter ───────────────────────────────────

let unitIdCounter = 0;
const HEX = 'xxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx';

// Simple uuid-like generator without external deps
function uid(prefix: string): string {
  unitIdCounter += 1;
  const raw = HEX.replace(/x/g, (c) => {
    const r = (unitIdCounter + Math.random() * 16) % 16 | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
  return `${prefix}_${raw}`;
}

// ─── Unit Creation ─────────────────────────────────────

export function createUnit(def: UnitDefinition, ownerId: string, starLevel: 1 | 2 | 3 = 1): Unit {
  const multiplier = 2 ** (starLevel - 1);
  return {
    id: uid(def.id),
    definitionId: def.id,
    ownerId,
    position: null,
    currentHp: def.baseHp * multiplier,
    maxHp: def.baseHp * multiplier,
    attackDamage: def.baseAttack * multiplier,
    armor: def.baseArmor,
    attackSpeed: def.attackSpeed,
    attackRange: def.attackRange,
    mana: 0,
    maxMana: 100,
    starLevel,
    ability: def.ability ? { ...def.ability } : undefined,
    jumpToBackline: def.jumpToBackline ?? false,
    assetPath: def.assetPath,
    dodgeChance: 0,
    critChance: 0,
    critDamageBonus: 0,
    spellPowerBonus: 0,
    attackSpeedBonus: 0,
  };
}

// ─── Synergy Bonuses ───────────────────────────────────

export function applySynergyBonuses(unit: Unit, bonuses: SynergyEffect[]): Unit {
  if (bonuses.length === 0) return unit;

  let totalAttackBonus = 0;
  let totalArmorBonus = 0;
  let totalHpBonus = 0;
  let totalMaxHpPercent = 0;
  let totalDodgeChance = 0;
  let totalCritChance = 0;
  let totalCritDamageBonus = 0;
  let totalSpellPowerBonus = 0;
  let totalAttackSpeedBonus = 0;

  for (const b of bonuses) {
    if (b.attackBonus) totalAttackBonus += b.attackBonus;
    if (b.armorBonus) totalArmorBonus += b.armorBonus;
    if (b.hpBonus) totalHpBonus += b.hpBonus;
    if (b.maxHpBonus) totalMaxHpPercent += b.maxHpBonus; // percentage
    if (b.dodgeChance) totalDodgeChance += b.dodgeChance;
    if (b.critChance) totalCritChance += b.critChance;
    if (b.critDamageBonus) totalCritDamageBonus += b.critDamageBonus;
    if (b.spellPowerBonus) totalSpellPowerBonus += b.spellPowerBonus;
    if (b.attackSpeedBonus) totalAttackSpeedBonus += b.attackSpeedBonus;
  }

  const hpFromPercent = Math.round(unit.maxHp * totalMaxHpPercent / 100);
  const newMaxHp = unit.maxHp + totalHpBonus + hpFromPercent;
  const hpRatio = unit.maxHp > 0 ? unit.currentHp / unit.maxHp : 1;
  const newCurrentHp = Math.min(Math.round(newMaxHp * hpRatio), newMaxHp);

  return {
    ...unit,
    attackDamage: unit.attackDamage + totalAttackBonus,
    armor: unit.armor + totalArmorBonus,
    maxHp: newMaxHp,
    currentHp: newCurrentHp,
    dodgeChance: (unit.dodgeChance ?? 0) + totalDodgeChance,
    critChance: (unit.critChance ?? 0) + totalCritChance,
    critDamageBonus: (unit.critDamageBonus ?? 0) + totalCritDamageBonus,
    spellPowerBonus: (unit.spellPowerBonus ?? 0) + totalSpellPowerBonus,
    attackSpeedBonus: (unit.attackSpeedBonus ?? 0) + totalAttackSpeedBonus,
  };
}

// ─── Initial State ─────────────────────────────────────

const AI_PERSONAS: AiPersona[] = ['aggressive', 'economy', 'balanced', 'synergy_hunter', 'flexible'];

export function createInitialState(): GameState {
  const human: Player = {
    id: uid('player'),
    name: 'You',
    isHuman: true,
    hp: 100,
    gold: 3,
    level: 1,
    xp: 0,
    xpToLevel: getLevelXpRequirement(1),
    bench: [],
    board: [],
    synergies: [],
    status: 'alive',
    winStreak: 0,
    lossStreak: 0,
    lastOpponentId: null,
  };

  const aiPlayers: Player[] = AI_PERSONAS.map((persona, i) => ({
    id: uid('player'),
    name: `AI ${persona}`,
    isHuman: false,
    hp: 100,
    gold: 3,
    level: 1,
    xp: 0,
    xpToLevel: getLevelXpRequirement(1),
    bench: [],
    board: [],
    synergies: [],
    status: 'alive',
    persona,
    winStreak: 0,
    lossStreak: 0,
    lastOpponentId: null,
  }));

  return {
    phase: 'LOBBY',
    round: 0,
    players: [human, ...aiPlayers],
    humanPlayerId: human.id,
    shop: [],
    globalTimer: 0,
    battleEvents: [],
    battleTick: 0,
    winner: null,
  };
}

// ─── Immutability Helpers ──────────────────────────────

export function updatePlayer(player: Player, changes: Partial<Player>): Player {
  return { ...player, ...changes };
}

export function updateUnit(unit: Unit, changes: Partial<Unit>): Unit {
  return { ...unit, ...changes };
}

export function addGold(player: Player, amount: number): Player {
  return updatePlayer(player, { gold: player.gold + amount });
}

export function spendGold(player: Player, amount: number): Player {
  return updatePlayer(player, { gold: player.gold - amount });
}

export function updatePlayers(state: GameState, playerId: string, changes: Partial<Player>): GameState {
  return {
    ...state,
    players: state.players.map(p =>
      p.id === playerId ? updatePlayer(p, changes) : p,
    ),
  };
}

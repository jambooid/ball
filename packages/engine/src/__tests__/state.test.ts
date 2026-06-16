import { describe, it, expect } from 'vitest';
import { createInitialState, createUnit, applySynergyBonuses, getLevelXpRequirement, updatePlayer, updateUnit, addGold, spendGold, updatePlayers } from '../state';
import type { UnitDefinition, Player, GameState } from '../types';

const def: UnitDefinition = {
  id: 'test_warrior',
  name: 'Test Warrior',
  race: 'Human',
  class: 'Warrior',
  cost: 1,
  baseHp: 100,
  baseAttack: 20,
  attackSpeed: 1.0,
  attackRange: 1,
  baseArmor: 5,
};

describe('createInitialState', () => {
  const state = createInitialState();

  it('starts in LOBBY phase', () => { expect(state.phase).toBe('LOBBY'); });
  it('has 6 players (1 human + 5 AI)', () => { expect(state.players.length).toBe(6); });
  it('one player is human', () => { expect(state.players.filter(p => p.isHuman).length).toBe(1); });
  it('5 players are AI', () => { expect(state.players.filter(p => !p.isHuman).length).toBe(5); });
  it('all players start at 100 HP', () => { state.players.forEach(p => expect(p.hp).toBe(100)); });
  it('AI players have distinct personas', () => {
    const aiPersonas = state.players.filter(p => !p.isHuman).map(p => p.persona);
    expect(new Set(aiPersonas).size).toBe(5);
  });
  it('human starts at level 1 with 0 XP and 3 gold', () => {
    const human = state.players.find(p => p.isHuman)!;
    expect(human.level).toBe(1);
    expect(human.xp).toBe(0);
    expect(human.gold).toBe(3);
  });
  it('starts with empty shop at round 0', () => {
    expect(state.shop.length).toBe(0);
    expect(state.round).toBe(0);
  });
  it('has a humanPlayerId matching the human player', () => {
    const human = state.players.find(p => p.isHuman)!;
    expect(state.humanPlayerId).toBe(human.id);
  });
});

describe('createUnit', () => {
  const player: Player = {
    id: 'p1', name: 'Test', isHuman: true, hp: 100, gold: 10,
    level: 1, xp: 0, xpToLevel: 4, bench: [], board: [],
    synergies: [], status: 'alive', winStreak: 0, lossStreak: 0, lastOpponentId: null,
  };
  const unit = createUnit(def, player.id);

  it('creates from definition', () => {
    expect(unit.definitionId).toBe('test_warrior');
    expect(unit.ownerId).toBe('p1');
    expect(unit.starLevel).toBe(1);
  });
  it('sets base stats correctly', () => {
    expect(unit.maxHp).toBe(100);
    expect(unit.currentHp).toBe(100);
    expect(unit.attackDamage).toBe(20);
    expect(unit.armor).toBe(5);
  });
  it('starts with 0 mana, maxMana 100', () => {
    expect(unit.mana).toBe(0);
    expect(unit.maxMana).toBe(100);
  });
  it('generates unique ids', () => {
    const u2 = createUnit(def, player.id);
    expect(unit.id).not.toBe(u2.id);
  });
  it('starts on bench (position null)', () => { expect(unit.position).toBeNull(); });
  it('applies star multiplier (1-star = x1)', () => {
    expect(unit.attackDamage).toBe(20);
    expect(unit.maxHp).toBe(100);
  });
  it('applies star multiplier (2-star = x2)', () => {
    const u2 = createUnit(def, player.id, 2);
    expect(u2.maxHp).toBe(200);
    expect(u2.attackDamage).toBe(40);
  });
  it('applies star multiplier (3-star = x4)', () => {
    const u3 = createUnit(def, player.id, 3);
    expect(u3.maxHp).toBe(400);
    expect(u3.attackDamage).toBe(80);
  });
  it('carries forward ability, jumpToBackline, and assetPath', () => {
    const defWithAbility: UnitDefinition = {
      ...def,
      ability: {
        name: 'Slash',
        description: 'A powerful slash',
        manaCost: 50,
        type: 'targeted',
        effect: { damageMultiplier: 1.5 },
      },
      jumpToBackline: true,
      assetPath: '/units/warrior.png',
    };
    const u = createUnit(defWithAbility, player.id);
    expect(u.ability).toBeDefined();
    expect(u.ability!.name).toBe('Slash');
    expect(u.jumpToBackline).toBe(true);
    expect(u.assetPath).toBe('/units/warrior.png');
  });
});

describe('applySynergyBonuses', () => {
  it('applies hp, attack, and armor bonuses cumulatively', () => {
    const unit = createUnit(def, 'p1');
    const bonuses = [
      { attackBonus: 10, armorBonus: 5, hpBonus: 0, dodgeChance: 0, critChance: 0, critDamageBonus: 0, spellPowerBonus: 0, maxHpBonus: 0, attackSpeedBonus: 0 },
      { attackBonus: 0, armorBonus: 0, hpBonus: 200, dodgeChance: 0, critChance: 0, critDamageBonus: 0, spellPowerBonus: 0, maxHpBonus: 0, attackSpeedBonus: 0 },
    ];
    const modified = applySynergyBonuses(unit, bonuses);
    expect(modified.attackDamage).toBe(30);
    expect(modified.armor).toBe(10);
    expect(modified.maxHp).toBe(300);
    expect(modified.currentHp).toBe(300);
  });

  it('applies maxHpBonus separately from hpBonus and keeps currentHp proportional', () => {
    const unit = createUnit(def, 'p1'); // maxHp=100, currentHp=100
    const bonuses = [
      { attackBonus: 0, armorBonus: 0, hpBonus: 0, dodgeChance: 0, critChance: 0, critDamageBonus: 0, spellPowerBonus: 0, maxHpBonus: 50, attackSpeedBonus: 0 },
    ];
    const modified = applySynergyBonuses(unit, bonuses);
    expect(modified.maxHp).toBe(150);
    expect(modified.currentHp).toBe(150); // full hp, so currentHp matches maxHp
  });

  it('handles damaged unit currentHp correctly', () => {
    const unit = { ...createUnit(def, 'p1'), currentHp: 50 }; // half hp
    const bonuses = [
      { attackBonus: 0, armorBonus: 0, hpBonus: 0, dodgeChance: 0, critChance: 0, critDamageBonus: 0, spellPowerBonus: 0, maxHpBonus: 100, attackSpeedBonus: 0 },
    ];
    const modified = applySynergyBonuses(unit, bonuses);
    expect(modified.maxHp).toBe(200); // 100 base + 100 bonus
    expect(modified.currentHp).toBe(100); // 50/100 * 200 = 100
  });

  it('returns identity when no bonuses', () => {
    const unit = createUnit(def, 'p1');
    const modified = applySynergyBonuses(unit, []);
    expect(modified.maxHp).toBe(100);
    expect(modified.attackDamage).toBe(20);
    expect(modified.armor).toBe(5);
    expect(modified.currentHp).toBe(100);
  });
});

describe('getLevelXpRequirement', () => {
  it.each([
    [1, 4],
    [2, 8],
    [3, 12],
    [4, 18],
    [5, 24],
    [6, 30],
    [7, 36],
    [8, 44],
    [9, 52],
    [10, 0],
  ] as const)('level %i requires %i XP', (level, expected) => {
    expect(getLevelXpRequirement(level)).toBe(expected);
  });

  it('returns 0 for level 10+', () => {
    expect(getLevelXpRequirement(10)).toBe(0);
    expect(getLevelXpRequirement(11)).toBe(0);
    expect(getLevelXpRequirement(99)).toBe(0);
  });
});

describe('updatePlayer', () => {
  const player: Player = {
    id: 'p1', name: 'Test', isHuman: true, hp: 100, gold: 10,
    level: 1, xp: 0, xpToLevel: 4, bench: [], board: [],
    synergies: [], status: 'alive', winStreak: 0, lossStreak: 0, lastOpponentId: null,
  };

  it('returns a new object', () => {
    const updated = updatePlayer(player, { hp: 50 });
    expect(updated).not.toBe(player);
  });

  it('applies partial changes', () => {
    const updated = updatePlayer(player, { hp: 50, gold: 5 });
    expect(updated.hp).toBe(50);
    expect(updated.gold).toBe(5);
  });

  it('keeps unchanged fields', () => {
    const updated = updatePlayer(player, { hp: 50 });
    expect(updated.name).toBe('Test');
    expect(updated.level).toBe(1);
  });
});

describe('updateUnit', () => {
  const unit = createUnit(def, 'p1');

  it('returns a new object', () => {
    const updated = updateUnit(unit, { currentHp: 50 });
    expect(updated).not.toBe(unit);
  });

  it('applies partial changes', () => {
    const updated = updateUnit(unit, { currentHp: 50, mana: 30 });
    expect(updated.currentHp).toBe(50);
    expect(updated.mana).toBe(30);
  });

  it('keeps unchanged fields', () => {
    const updated = updateUnit(unit, { currentHp: 50 });
    expect(updated.attackDamage).toBe(20);
    expect(updated.ownerId).toBe('p1');
  });
});

describe('addGold', () => {
  const player: Player = {
    id: 'p1', name: 'Test', isHuman: true, hp: 100, gold: 10,
    level: 1, xp: 0, xpToLevel: 4, bench: [], board: [],
    synergies: [], status: 'alive', winStreak: 0, lossStreak: 0, lastOpponentId: null,
  };

  it('adds gold', () => {
    const updated = addGold(player, 5);
    expect(updated.gold).toBe(15);
  });

  it('returns new object', () => {
    const updated = addGold(player, 5);
    expect(updated).not.toBe(player);
  });
});

describe('spendGold', () => {
  const player: Player = {
    id: 'p1', name: 'Test', isHuman: true, hp: 100, gold: 10,
    level: 1, xp: 0, xpToLevel: 4, bench: [], board: [],
    synergies: [], status: 'alive', winStreak: 0, lossStreak: 0, lastOpponentId: null,
  };

  it('spends gold', () => {
    const updated = spendGold(player, 3);
    expect(updated.gold).toBe(7);
  });

  it('returns new object', () => {
    const updated = spendGold(player, 3);
    expect(updated).not.toBe(player);
  });
});

describe('updatePlayers', () => {
  const state: GameState = createInitialState();

  it('updates a specific player by id', () => {
    const target = state.players[0];
    const updated = updatePlayers(state, target.id, { hp: 1 });
    const found = updated.players.find(p => p.id === target.id)!;
    expect(found.hp).toBe(1);
  });

  it('does not modify other players', () => {
    const target = state.players[0];
    const other = state.players[1];
    const updated = updatePlayers(state, target.id, { hp: 1 });
    const otherAfter = updated.players.find(p => p.id === other.id)!;
    expect(otherAfter.hp).toBe(other.hp);
  });

  it('returns new state object', () => {
    const updated = updatePlayers(state, state.players[0].id, { hp: 1 });
    expect(updated).not.toBe(state);
  });

  it('returns new players array', () => {
    const updated = updatePlayers(state, state.players[0].id, { hp: 1 });
    expect(updated.players).not.toBe(state.players);
  });
});

import type { UnitDefinition } from '../types';

export const UNIT_DEFINITIONS: UnitDefinition[] = [
  // ── Human ──────────────────────────────────────────
  { id: 'human_warrior',    name: 'Knight',      race: 'Human', class: 'Warrior',  cost: 1, baseHp: 120, baseAttack: 22, attackSpeed: 0.9,  attackRange: 1, baseArmor: 8 },
  { id: 'human_archer',     name: 'Ranger',      race: 'Human', class: 'Archer',   cost: 2, baseHp: 80,  baseAttack: 30, attackSpeed: 1.2,  attackRange: 3, baseArmor: 3 },
  { id: 'human_mage',       name: 'Sorceress',   race: 'Human', class: 'Mage',     cost: 3, baseHp: 70,  baseAttack: 25, attackSpeed: 0.8,  attackRange: 2, baseArmor: 2, ability: { name: 'Fireball', description: 'Deals 150% damage to target', manaCost: 100, type: 'targeted', effect: { damageMultiplier: 1.5 } } },
  { id: 'human_healer',     name: 'Cleric',      race: 'Human', class: 'Healer',   cost: 2, baseHp: 90,  baseAttack: 15, attackSpeed: 0.7,  attackRange: 2, baseArmor: 4, ability: { name: 'Heal', description: 'Heals ally for 80 HP', manaCost: 80, type: 'targeted', effect: { healAmount: 80 } } },
  { id: 'human_tank',       name: 'Paladin',     race: 'Human', class: 'Tank',     cost: 3, baseHp: 200, baseAttack: 18, attackSpeed: 0.6,  attackRange: 1, baseArmor: 12 },
  { id: 'human_assassin',   name: 'Spy',         race: 'Human', class: 'Assassin', cost: 2, baseHp: 85,  baseAttack: 32, attackSpeed: 1.1,  attackRange: 1, baseArmor: 3, jumpToBackline: true },

  // ── Elf ────────────────────────────────────────────
  { id: 'elf_warrior',      name: 'Blade',       race: 'Elf', class: 'Warrior',   cost: 2, baseHp: 100, baseAttack: 26, attackSpeed: 1.1,  attackRange: 1, baseArmor: 5 },
  { id: 'elf_archer',       name: 'Sniper',      race: 'Elf', class: 'Archer',    cost: 3, baseHp: 75,  baseAttack: 38, attackSpeed: 1.4,  attackRange: 4, baseArmor: 2 },
  { id: 'elf_mage',         name: 'Druid',       race: 'Elf', class: 'Mage',      cost: 2, baseHp: 85,  baseAttack: 22, attackSpeed: 0.9,  attackRange: 2, baseArmor: 3, ability: { name: 'Entangle', description: 'Stuns target for 60 ticks', manaCost: 100, type: 'targeted', effect: { stunDuration: 60 } } },
  { id: 'elf_healer',       name: 'Priestess',   race: 'Elf', class: 'Healer',    cost: 1, baseHp: 70,  baseAttack: 12, attackSpeed: 0.8,  attackRange: 2, baseArmor: 2, ability: { name: 'Regrowth', description: 'Heals ally for 60 HP', manaCost: 70, type: 'targeted', effect: { healAmount: 60 } } },
  { id: 'elf_tank',         name: 'Warden',      race: 'Elf', class: 'Tank',      cost: 4, baseHp: 250, baseAttack: 22, attackSpeed: 0.7,  attackRange: 1, baseArmor: 10 },
  { id: 'elf_assassin',     name: 'Shadow',      race: 'Elf', class: 'Assassin',  cost: 3, baseHp: 90,  baseAttack: 40, attackSpeed: 1.3,  attackRange: 1, baseArmor: 3, jumpToBackline: true },

  // ── Undead ─────────────────────────────────────────
  { id: 'undead_warrior',   name: 'Death Knight',race: 'Undead', class: 'Warrior', cost: 3, baseHp: 140, baseAttack: 28, attackSpeed: 0.9, attackRange: 1, baseArmor: 7 },
  { id: 'undead_archer',    name: 'Bone Archer', race: 'Undead', class: 'Archer',  cost: 1, baseHp: 60,  baseAttack: 24, attackSpeed: 1.1, attackRange: 3, baseArmor: 2 },
  { id: 'undead_mage',      name: 'Lich',        race: 'Undead', class: 'Mage',    cost: 4, baseHp: 80,  baseAttack: 35, attackSpeed: 0.7, attackRange: 2, baseArmor: 3, ability: { name: 'Frost Nova', description: 'AOE damage 120% in radius 2', manaCost: 100, type: 'aoe', effect: { damageMultiplier: 1.2, aoeRadius: 2 } } },
  { id: 'undead_healer',    name: 'Necromancer', race: 'Undead', class: 'Healer',  cost: 3, baseHp: 75,  baseAttack: 18, attackSpeed: 0.8, attackRange: 2, baseArmor: 2, ability: { name: 'Life Drain', description: 'Heals self for 100', manaCost: 90, type: 'self', effect: { healAmount: 100 } } },
  { id: 'undead_tank',      name: 'Abomination', race: 'Undead', class: 'Tank',    cost: 2, baseHp: 220, baseAttack: 16, attackSpeed: 0.5, attackRange: 1, baseArmor: 8 },
  { id: 'undead_assassin',  name: 'Wraith',      race: 'Undead', class: 'Assassin',cost: 4, baseHp: 100, baseAttack: 45, attackSpeed: 1.2, attackRange: 1, baseArmor: 4, jumpToBackline: true },

  // ── Orc ────────────────────────────────────────────
  { id: 'orc_warrior',      name: 'Berserker',   race: 'Orc', class: 'Warrior',   cost: 3, baseHp: 180, baseAttack: 35, attackSpeed: 0.8,  attackRange: 1, baseArmor: 5 },
  { id: 'orc_archer',       name: 'Spear Thrower',race:'Orc', class: 'Archer',    cost: 2, baseHp: 110, baseAttack: 28, attackSpeed: 0.9,  attackRange: 2, baseArmor: 4 },
  { id: 'orc_mage',         name: 'Shaman',      race: 'Orc', class: 'Mage',      cost: 1, baseHp: 100, baseAttack: 18, attackSpeed: 0.7,  attackRange: 2, baseArmor: 3, ability: { name: 'Bloodlust', description: 'Buffs ally +15 attack for 80 ticks', manaCost: 80, type: 'targeted', effect: { buffAttack: 15, buffDuration: 80 } } },
  { id: 'orc_healer',       name: 'Witch Doctor',race: 'Orc', class: 'Healer',    cost: 2, baseHp: 95,  baseAttack: 14, attackSpeed: 0.7,  attackRange: 2, baseArmor: 3, ability: { name: 'Healing Ward', description: 'Heals ally for 70 HP', manaCost: 75, type: 'targeted', effect: { healAmount: 70 } } },
  { id: 'orc_tank',         name: 'Warlord',     race: 'Orc', class: 'Tank',      cost: 4, baseHp: 300, baseAttack: 24, attackSpeed: 0.6,  attackRange: 1, baseArmor: 10 },
  { id: 'orc_assassin',     name: 'Stalker',     race: 'Orc', class: 'Assassin',  cost: 2, baseHp: 120, baseAttack: 30, attackSpeed: 1.0,  attackRange: 1, baseArmor: 4 },

  // ── Beast ──────────────────────────────────────────
  { id: 'beast_warrior',    name: 'Werewolf',    race: 'Beast', class: 'Warrior',  cost: 2, baseHp: 130, baseAttack: 28, attackSpeed: 1.0,  attackRange: 1, baseArmor: 4 },
  { id: 'beast_archer',     name: 'HawkEye',     race: 'Beast', class: 'Archer',   cost: 3, baseHp: 85,  baseAttack: 35, attackSpeed: 1.3,  attackRange: 3, baseArmor: 2 },
  { id: 'beast_mage',       name: 'Storm Caller',race: 'Beast', class: 'Mage',     cost: 3, baseHp: 80,  baseAttack: 28, attackSpeed: 0.8,  attackRange: 2, baseArmor: 2, ability: { name: 'Lightning', description: 'Deals 130% damage to target', manaCost: 90, type: 'targeted', effect: { damageMultiplier: 1.3 } } },
  { id: 'beast_healer',     name: 'Nymph',       race: 'Beast', class: 'Healer',   cost: 1, baseHp: 65,  baseAttack: 10, attackSpeed: 0.9,  attackRange: 2, baseArmor: 1, ability: { name: 'Mend', description: 'Heals ally for 50 HP', manaCost: 60, type: 'targeted', effect: { healAmount: 50 } } },
  { id: 'beast_tank',       name: 'Bear',        race: 'Beast', class: 'Tank',     cost: 2, baseHp: 240, baseAttack: 20, attackSpeed: 0.5,  attackRange: 1, baseArmor: 7 },
  { id: 'beast_assassin',   name: 'Prowler',     race: 'Beast', class: 'Assassin', cost: 3, baseHp: 95,  baseAttack: 38, attackSpeed: 1.2,  attackRange: 1, baseArmor: 3, jumpToBackline: true },

  // ── High cost specials ─────────────────────────────
  { id: 'dragon_warrior',   name: 'Dragon Knight',race:'Human', class: 'Warrior', cost: 5, baseHp: 250, baseAttack: 50, attackSpeed: 0.8, attackRange: 1, baseArmor: 12, ability: { name: 'Dragon Breath', description: 'AOE 200% damage radius 2', manaCost: 120, type: 'aoe', effect: { damageMultiplier: 2.0, aoeRadius: 2 } } },
  { id: 'phoenix_mage',     name: 'Phoenix',    race: 'Beast', class: 'Mage',     cost: 5, baseHp: 150, baseAttack: 40, attackSpeed: 0.7, attackRange: 2, baseArmor: 5,  ability: { name: 'Rebirth', description: 'Heals to full HP on death once', manaCost: 999, type: 'passive', effect: { healAmount: 999 } } },
];

export function getUnitDefinition(id: string): UnitDefinition | undefined {
  return UNIT_DEFINITIONS.find(u => u.id === id);
}

export function getUnitsByCost(cost: number): UnitDefinition[] {
  return UNIT_DEFINITIONS.filter(u => u.cost === cost);
}

export function getUnitsByRace(race: string): UnitDefinition[] {
  return UNIT_DEFINITIONS.filter(u => u.race === race);
}

export function getUnitsByClass(cls: string): UnitDefinition[] {
  return UNIT_DEFINITIONS.filter(u => u.class === cls);
}

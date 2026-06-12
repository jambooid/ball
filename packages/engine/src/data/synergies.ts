import type { Synergy } from '../types';

export const RACE_SYNERGIES: Synergy[] = [
  {
    type: 'race',
    name: 'Human',
    thresholds: [
      { count: 2, description: '+15% attack', effect: { attackBonus: 15 } },
      { count: 4, description: '+35% attack', effect: { attackBonus: 35 } },
      { count: 6, description: '+65% attack', effect: { attackBonus: 65 } },
    ],
  },
  {
    type: 'race',
    name: 'Elf',
    thresholds: [
      { count: 2, description: '+15% dodge', effect: { dodgeChance: 15 } },
      { count: 4, description: '+30% dodge', effect: { dodgeChance: 30 } },
    ],
  },
  {
    type: 'race',
    name: 'Undead',
    thresholds: [
      { count: 2, description: 'Enemies -10 armor', effect: { armorBonus: -10 } },
      { count: 4, description: 'Enemies -20 armor', effect: { armorBonus: -20 } },
    ],
  },
  {
    type: 'race',
    name: 'Orc',
    thresholds: [
      { count: 2, description: '+250 HP', effect: { hpBonus: 250 } },
      { count: 4, description: '+600 HP', effect: { hpBonus: 600 } },
    ],
  },
  {
    type: 'race',
    name: 'Beast',
    thresholds: [
      { count: 2, description: '+15% attack speed', effect: { attackSpeedBonus: 15 } },
      { count: 4, description: '+30% attack speed', effect: { attackSpeedBonus: 30 } },
      { count: 6, description: '+55% attack speed', effect: { attackSpeedBonus: 55 } },
    ],
  },
];

export const CLASS_SYNERGIES: Synergy[] = [
  {
    type: 'class',
    name: 'Warrior',
    thresholds: [
      { count: 2, description: '+15 armor', effect: { armorBonus: 15 } },
      { count: 4, description: '+35 armor', effect: { armorBonus: 35 } },
    ],
  },
  {
    type: 'class',
    name: 'Archer',
    thresholds: [
      { count: 2, description: '+15% crit chance', effect: { critChance: 15 } },
      { count: 4, description: '+35% crit chance', effect: { critChance: 35 } },
    ],
  },
  {
    type: 'class',
    name: 'Healer',
    thresholds: [
      { count: 2, description: 'Heal 10% HP per tick', effect: { hpBonus: 10 } },
      { count: 4, description: 'Heal 25% HP per tick', effect: { hpBonus: 25 } },
    ],
  },
  {
    type: 'class',
    name: 'Mage',
    thresholds: [
      { count: 2, description: '+25% spell power', effect: { spellPowerBonus: 25 } },
      { count: 4, description: '+60% spell power', effect: { spellPowerBonus: 60 } },
    ],
  },
  {
    type: 'class',
    name: 'Assassin',
    thresholds: [
      { count: 2, description: '+15% crit damage', effect: { critDamageBonus: 15 } },
      { count: 4, description: '+40% crit damage', effect: { critDamageBonus: 40 } },
    ],
  },
  {
    type: 'class',
    name: 'Tank',
    thresholds: [
      { count: 2, description: '+15% max HP', effect: { maxHpBonus: 15 } },
      { count: 4, description: '+35% max HP', effect: { maxHpBonus: 35 } },
    ],
  },
];

export function getSynergy(
  type: 'race' | 'class',
  name: string,
): Synergy | undefined {
  const list = type === 'race' ? RACE_SYNERGIES : CLASS_SYNERGIES;
  return list.find((s) => s.name === name);
}

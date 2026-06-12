import type { ActiveSynergy, Synergy, Unit } from '../types';
import { getUnitDefinition } from '../data/units';
import { getSynergy } from '../data/synergies';

function matchSynergy(
  synergyType: 'race' | 'class',
  name: string,
  count: number,
): ActiveSynergy | null {
  const synergy: Synergy | undefined = getSynergy(synergyType, name);
  if (!synergy) return null;

  let bestThreshold = null;
  let bestLevel = 0;

  for (let i = 0; i < synergy.thresholds.length; i++) {
    const threshold = synergy.thresholds[i];
    if (count >= threshold.count) {
      bestThreshold = threshold;
      bestLevel = i + 1;
    }
  }

  if (!bestThreshold) return null;

  return {
    type: synergyType,
    name,
    activeLevel: bestLevel,
    threshold: bestThreshold,
  };
}

export function calculateSynergies(boardUnits: Unit[]): ActiveSynergy[] {
  const raceCounts = new Map<string, number>();
  const classCounts = new Map<string, number>();

  for (const unit of boardUnits) {
    const def = getUnitDefinition(unit.definitionId);
    if (!def) continue;

    raceCounts.set(def.race, (raceCounts.get(def.race) ?? 0) + 1);
    classCounts.set(def.class, (classCounts.get(def.class) ?? 0) + 1);
  }

  const result: ActiveSynergy[] = [];

  for (const [raceName, count] of raceCounts) {
    const active = matchSynergy('race', raceName, count);
    if (active) result.push(active);
  }

  for (const [className, count] of classCounts) {
    const active = matchSynergy('class', className, count);
    if (active) result.push(active);
  }

  return result;
}

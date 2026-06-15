import type { Unit, BattleEvent } from '../types';
import { hexDistance, hexNeighbors, isHexOnBoard } from '../hex';

// ─── Damage Calculation ────────────────────────────────────

/**
 * Calculate final damage after armor reduction with ±10% random variance.
 * Minimum damage is always 1.
 */
export function calculateDamage(rawDamage: number, armor: number): number {
  const afterArmor = rawDamage - armor;
  const base = Math.max(afterArmor, 1);
  const variance = 0.9 + Math.random() * 0.2; // 0.9 to 1.1
  return Math.max(Math.round(base * variance), 1);
}

// ─── Assassin Jump Resolution ──────────────────────────────

/**
 * Units with jumpToBackline leap to an adjacent hex near the farthest
 * enemy unit, before the first tick of combat.
 * Returns a new array with updated positions for jumping units.
 */
export function resolveAssassinJumps(
  teamA: Unit[],
  teamB: Unit[],
): Unit[] {
  if (teamB.length === 0) return teamA;

  return teamA.map((unit) => {
    if (!unit.jumpToBackline || !unit.position) return unit;

    // Find the farthest enemy
    let farthestEnemy: Unit | null = null;
    let maxDist = -1;

    for (const enemy of teamB) {
      if (!enemy.position) continue;
      const dist = hexDistance(unit.position, enemy.position);
      if (dist > maxDist) {
        maxDist = dist;
        farthestEnemy = enemy;
      }
    }

    if (!farthestEnemy || !farthestEnemy.position) return unit;

    // Find an adjacent hex to the farthest enemy that is on the board
    // and closest to the jumping unit's original position
    const neighbors = hexNeighbors(farthestEnemy.position).filter(isHexOnBoard);

    if (neighbors.length === 0) return unit;

    // Pick the neighbor closest to our original position
    let bestNeighbor = neighbors[0];
    let bestDist = hexDistance(unit.position, bestNeighbor);

    for (const n of neighbors) {
      const d = hexDistance(unit.position, n);
      if (d < bestDist) {
        bestDist = d;
        bestNeighbor = n;
      }
    }

    return { ...unit, position: { ...bestNeighbor } };
  });
}

// ─── Movement ─────────────────────────────────────────────

/** Ticks between each move step. Attack cooldowns are independent. */
const MOVE_COOLDOWN = 30;

/**
 * Move each unit one step toward its nearest enemy, if:
 * 1. The nearest enemy is farther than the unit's attackRange, AND
 * 2. The unit's move cooldown has elapsed.
 *
 * Move cooldowns are tick-based — a unit that moves at tick T can move again
 * at tick T + MOVE_COOLDOWN (default 10).
 *
 * Units already in attack range stay put and continue attacking normally.
 */
export function moveUnitsTowardEnemy(
  units: Unit[],
  enemies: Unit[],
  moveCooldowns: Map<string, number>,
  tick: number,
): { moved: Unit[]; cooldowns: Map<string, number> } {
  const newCd = new Map(moveCooldowns);

  const moved = units.map(unit => {
    if (!unit.position || unit.currentHp <= 0) return unit;

    // Respect move cooldown
    const nextMoveAt = moveCooldowns.get(unit.id) ?? 0;
    if (tick < nextMoveAt) return unit;

    // Find nearest alive enemy
    let nearest: Unit | null = null;
    let nearestDist = Infinity;
    for (const enemy of enemies) {
      if (!enemy.position || enemy.currentHp <= 0) continue;
      const d = hexDistance(unit.position, enemy.position);
      if (d < nearestDist) { nearestDist = d; nearest = enemy; }
    }

    if (!nearest || !nearest.position) return unit;

    // Already in attack range? Stay put and attack
    if (nearestDist <= unit.attackRange) return unit;

    // Build occupied-hex set (alive allies)
    const occupied = new Set(
      units
        .filter(u => u.id !== unit.id && u.currentHp > 0 && u.position)
        .map(u => `${u.position!.q},${u.position!.r}`),
    );

    // Pick the unoccupied neighbor closest to the target
    let bestHex = unit.position;
    let bestDist = nearestDist;
    for (const n of hexNeighbors(unit.position)) {
      if (!isHexOnBoard(n)) continue;
      if (occupied.has(`${n.q},${n.r}`)) continue;
      // Also avoid stepping onto an enemy position
      if (enemies.some(e => e.currentHp > 0 && e.position &&
          e.position.q === n.q && e.position.r === n.r)) continue;
      const d = hexDistance(n, nearest.position);
      if (d < bestDist) { bestDist = d; bestHex = n; }
    }

    // Mark move cooldown (even if we didn't move — stuck = blocked by allies)
    newCd.set(unit.id, tick + MOVE_COOLDOWN);

    if (bestHex.q === unit.position.q && bestHex.r === unit.position.r) return unit;
    return { ...unit, position: { ...bestHex } };
  });

  return { moved, cooldowns: newCd };
}

// ─── Combat Tick Resolution ────────────────────────────────

/**
 * The cooldown interval (in ticks) between attacks = 60 / effectiveAttackSpeed.
 * Effective attack speed includes Beast synergy bonus (percentage).
 * tick 0 means the first tick — units start with cooldown 0 so they attack
 * immediately.
 */
function getAttackCooldown(unit: Unit): number {
  const bonus = (unit.attackSpeedBonus ?? 0) / 100;
  const effectiveSpeed = unit.attackSpeed * (1 + bonus);
  return Math.max(Math.round(60 / effectiveSpeed), 1);
}

/**
 * Resolve a single combat tick.
 * Each unit attacks the nearest enemy in range, if its cooldown has elapsed.
 * Supports: dodge (Elf synergy), crit (Archer/Assassin synergies),
 * attack speed bonus (Beast synergy).
 * Returns updated unit arrays plus battle events for this tick.
 */
export function resolveCombatTick(
  teamAUnits: Unit[],
  teamBUnits: Unit[],
  tick: number,
  cooldownsA?: Map<string, number>,
  cooldownsB?: Map<string, number>,
): { teamA: Unit[]; teamB: Unit[]; events: BattleEvent[]; cooldownsA: Map<string, number>; cooldownsB: Map<string, number> } {
  const events: BattleEvent[] = [];

  // Use provided cooldown maps or create fresh ones (backward compatible)
  const cdA = cooldownsA ?? new Map<string, number>();
  const cdB = cooldownsB ?? new Map<string, number>();

  // Helper: attempt an attack from one unit against the given enemies
  const attemptAttack = (
    attacker: Unit,
    enemies: Unit[],
    cooldowns: Map<string, number>,
  ): Unit[] => {
    if (!attacker.position) return enemies;

    const currentCd = cooldowns.get(attacker.id) ?? 0;
    if (currentCd > tick) return enemies;

    // Find the nearest enemy within attack range
    let nearestEnemy: Unit | null = null;
    let nearestDist = Infinity;

    for (const enemy of enemies) {
      if (!enemy.position) continue;
      const dist = hexDistance(attacker.position, enemy.position);
      if (dist <= attacker.attackRange && dist < nearestDist) {
        nearestDist = dist;
        nearestEnemy = enemy;
      }
    }

    if (!nearestEnemy) return enemies;

    // Apply attack cooldown (including Beast synergy attack speed bonus)
    const nextCd = tick + getAttackCooldown(attacker);
    cooldowns.set(attacker.id, nextCd);

    // ── Dodge check (Elf synergy) ──
    if ((nearestEnemy.dodgeChance ?? 0) > 0) {
      if (Math.random() * 100 < nearestEnemy.dodgeChance) {
        events.push({
          type: 'dodge',
          sourceId: attacker.id,
          sourceDefId: attacker.definitionId,
          targetId: nearestEnemy.id,
          targetDefId: nearestEnemy.definitionId,
          value: 0,
          tick,
        });
        return enemies; // Dodged — no damage dealt
      }
    }

    // ── Damage calculation ──
    let damage = calculateDamage(attacker.attackDamage, nearestEnemy.armor);
    let isCrit = false;

    // ── Crit check (Archer synergy + Assassin synergy) ──
    if ((attacker.critChance ?? 0) > 0) {
      if (Math.random() * 100 < attacker.critChance) {
        const critMultiplier = 1.5 + (attacker.critDamageBonus ?? 0) / 100;
        damage = Math.round(damage * critMultiplier);
        isCrit = true;
      }
    }

    // Update the enemy HP
    const newHp = Math.max(nearestEnemy.currentHp - damage, 0);

    events.push({
      type: isCrit ? 'crit_damage' : 'damage_dealt',
      sourceId: attacker.id,
      sourceDefId: attacker.definitionId,
      targetId: nearestEnemy.id,
      targetDefId: nearestEnemy.definitionId,
      value: damage,
      tick,
    });

    if (newHp <= 0) {
      events.push({
        type: 'death',
        sourceId: attacker.id,
        sourceDefId: attacker.definitionId,
        targetId: nearestEnemy.id,
        targetDefId: nearestEnemy.definitionId,
        value: 0,
        tick,
      });
    }

    return enemies.map((e) =>
      e.id === nearestEnemy!.id
        ? { ...e, currentHp: newHp }
        : e,
    );
  };

  // Process team A attacks first, then team B
  let resultB = teamBUnits;
  for (const unit of teamAUnits) {
    resultB = attemptAttack(unit, resultB, cdA);
  }

  let resultA = teamAUnits;
  for (const unit of teamBUnits) {
    resultA = attemptAttack(unit, resultA, cdB);
  }

  return { teamA: resultA, teamB: resultB, events, cooldownsA: cdA, cooldownsB: cdB };
}

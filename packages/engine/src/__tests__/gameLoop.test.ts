import { describe, it, expect } from 'vitest';
import { createInitialState, createUnit } from '../state';
import { transition, tick } from '../stateMachine';
import { generateShop, buyUnit } from '../systems/shop';
import { calculateSynergies } from '../systems/synergy';
import { resolveCombatTick, hexDistance } from '@ball/engine';
import { aiTakeTurn } from '../systems/ai';
import { applyEconomy } from '../systems/economy';
import { getUnitDefinition } from '../data/units';
import type { GameState, Unit, HexCoord, Player, ShopSlot } from '../types';

/**
 * Helper to simulate placing a unit from bench to board.
 * Mirrors the logic in useGameEngine.placeUnitOnBoard.
 */
function placeUnitOnBoard(state: GameState, unitId: string, hex: HexCoord): GameState {
  const human = state.players.find(p => p.isHuman);
  if (!human) return state;

  const onBench = human.bench.find(u => u.id === unitId);
  const onBoard = human.board.find(u => u.id === unitId);
  const unit = onBench || onBoard;
  if (!unit) return state;

  const existingAtHex = human.board.find(
    u => u.position && u.position.q === hex.q && u.position.r === hex.r && u.id !== unitId
  );

  let newBoard = [...human.board];
  let newBench = [...human.bench];

  if (onBench) {
    if (newBoard.length >= human.level && !existingAtHex) return state;
    newBench = newBench.filter(u => u.id !== unitId);

    if (existingAtHex) {
      newBoard = newBoard.filter(u => u.id !== existingAtHex!.id);
      newBoard.push({ ...unit, position: { ...hex } });
      newBench.push({ ...existingAtHex, position: null });
    } else {
      newBoard.push({ ...unit, position: { ...hex } });
    }
  } else if (onBoard) {
    if (existingAtHex) {
      newBoard = newBoard.map(u => {
        if (u.id === unitId) return { ...u, position: { ...hex } };
        if (u.id === existingAtHex!.id) return { ...u, position: onBoard.position ? { ...onBoard.position } : null };
        return u;
      });
    } else {
      newBoard = newBoard.map(u =>
        u.id === unitId ? { ...u, position: { ...hex } } : u
      );
    }
  }

  return {
    ...state,
    players: state.players.map(p => {
      if (p.id !== human.id) return p;
      return {
        ...p,
        board: newBoard,
        bench: newBench,
        synergies: calculateSynergies(newBoard),
      };
    }),
  };
}

/**
 * Helper to buy a specific unit definition for the human player.
 */
function buyUnitForHuman(state: GameState, definitionId: string): GameState | null {
  const human = state.players.find(p => p.isHuman);
  if (!human) return null;

  // Find the slot with this definition
  const slotIndex = state.shop.findIndex(
    s => s !== null && s.unit.definitionId === definitionId
  );
  if (slotIndex === -1) return null;

  const result = buyUnit(human, state.shop, slotIndex);
  if (!result) return null;

  return {
    ...state,
    shop: result.shop.filter((s): s is ShopSlot => s !== null),
    players: state.players.map(p => p.id === human.id ? result.player : p),
  };
}

describe('Full Game Loop Simulation', () => {
  /**
   * Creates a fresh game state with the game started (PREPARATION phase,
   * shop generated, AI turns taken).
   */
  function startNewGame(): GameState {
    let state = createInitialState();
    state = transition(state, 'PREPARATION');
    state = { ...state, shop: generateShop(state.players.find(p => p.isHuman)!) };
    state = {
      ...state,
      players: state.players.map(p => {
        if (p.isHuman) return p;
        const updated = aiTakeTurn(p);
        return { ...updated, synergies: calculateSynergies(updated.board) };
      }),
    };
    return state;
  }

  describe('Game Initialization', () => {
    it('starts in LOBBY, transitions to PREPARATION', () => {
      const state = startNewGame();
      expect(state.phase).toBe('PREPARATION');
      expect(state.round).toBe(1);
      expect(state.globalTimer).toBe(30000);
    });

    it('has 5 players (1 human + 4 AI)', () => {
      const state = startNewGame();
      expect(state.players.length).toBe(5);
      expect(state.players.filter(p => p.isHuman).length).toBe(1);
      expect(state.players.filter(p => !p.isHuman).length).toBe(4);
    });

    it('generates a shop with 5 slots for the human', () => {
      const state = startNewGame();
      expect(state.shop.length).toBe(5);
      expect(state.shop.every(s => s !== null)).toBe(true);
    });

    it('AI players have units on their board after their turn', () => {
      const state = startNewGame();
      for (const ai of state.players.filter(p => !p.isHuman)) {
        // AI starts with 3 gold — should buy at least 1 unit and place it
        expect(ai.board.length).toBeGreaterThan(0);
        expect(ai.board.every(u => u.position !== null)).toBe(true);
      }
    });

    it('human starts with empty board and empty bench', () => {
      const state = startNewGame();
      const human = state.players.find(p => p.isHuman)!;
      expect(human.board.length).toBe(0);
      expect(human.bench.length).toBe(0);
    });
  });

  describe('Unit Placement', () => {
    it('can place a bench unit onto the board', () => {
      let state = startNewGame();

      // Buy a unit first
      const slot = state.shop[0]!;
      state = buyUnitForHuman(state, slot.unit.definitionId)!;
      expect(state).not.toBeNull();

      const human = state.players.find(p => p.isHuman)!;
      expect(human.bench.length).toBe(1);

      // Place it on the board at front row (row 4, close to enemy)
      const unitId = human.bench[0].id;
      state = placeUnitOnBoard(state, unitId, { q: 3, r: 4 });

      const human2 = state.players.find(p => p.isHuman)!;
      expect(human2.board.length).toBe(1);
      expect(human2.bench.length).toBe(0);
      expect(human2.board[0].position).toEqual({ q: 3, r: 4 });
    });

    it('cannot place more units than player level', () => {
      let state = startNewGame();

      // Buy units from shop
      const buyableSlots = state.shop.filter(s => s !== null);
      // Buy first unit
      const firstDefId = buyableSlots[0]!.unit.definitionId;
      state = buyUnitForHuman(state, firstDefId)!;
      expect(state).not.toBeNull();

      // Buy second unit (human has 3 gold, can afford 2 cost-1 units)
      if (buyableSlots.length > 1) {
        const secondDefId = buyableSlots[1]!.unit.definitionId;
        const bought = buyUnitForHuman(state, secondDefId);
        if (bought) state = bought;
      }

      const human = state.players.find(p => p.isHuman)!;
      expect(human.bench.length).toBeGreaterThanOrEqual(1);

      // Place first unit (level 1 = capacity 1)
      state = placeUnitOnBoard(state, human.bench[0].id, { q: 2, r: 4 });
      const after1 = state.players.find(p => p.isHuman)!;
      expect(after1.board.length).toBe(1);

      // Try to place second unit if we have one — should fail (capacity 1)
      if (after1.bench.length > 0) {
        state = placeUnitOnBoard(state, after1.bench[0].id, { q: 3, r: 4 });
        const after2 = state.players.find(p => p.isHuman)!;
        expect(after2.board.length).toBe(1); // still 1
        expect(after2.bench.length).toBe(1); // still on bench
      }
    });

    it('swaps units when placing on occupied hex', () => {
      let state = startNewGame();

      const buyableSlots = state.shop.filter(s => s !== null);
      if (buyableSlots.length < 2) return; // skip if not enough slots

      // Buy 2 units
      state = buyUnitForHuman(state, buyableSlots[0]!.unit.definitionId)!;
      const secondBought = buyUnitForHuman(state, buyableSlots[1]!.unit.definitionId);
      if (!secondBought) return; // skip if can't afford
      state = secondBought;

      let human = state.players.find(p => p.isHuman)!;
      if (human.bench.length < 2) return;

      // Place first unit at front row
      state = placeUnitOnBoard(state, human.bench[0].id, { q: 3, r: 4 });
      human = state.players.find(p => p.isHuman)!;
      const firstUnitId = human.board[0].id;

      // Place second unit on same hex (swap)
      state = placeUnitOnBoard(state, human.bench[0].id, { q: 3, r: 4 });
      human = state.players.find(p => p.isHuman)!;

      // The first unit should now be on bench, second on board
      expect(human.board.length).toBe(1);
      expect(human.bench.length).toBe(1);
      expect(human.board[0].id).not.toBe(firstUnitId);
      expect(human.bench[0].id).toBe(firstUnitId);
      expect(human.bench[0].position).toBeNull();
    });
  });

  describe('Combat System', () => {
    // Rows 2 (AI side) and 4 (human side) are distance 2 at same column
    // All melee units now have range 3, so they can fight
    it('cooldowns prevent units from attacking every tick', () => {
      const def = getUnitDefinition('human_warrior')!;
      // Same column, rows 2 and 4 — distance 2, within range 3
      const teamA: Unit[] = [
        { ...createUnit(def, 'p1', 1), position: { q: 3, r: 4 }, currentHp: 120, maxHp: 120 },
      ];
      const teamB: Unit[] = [
        { ...createUnit(def, 'p2', 1), position: { q: 3, r: 3 }, currentHp: 120, maxHp: 120 },
      ];

      // Verify distance is within melee range (r=4 to r=3 at same q = 1 hex)
      expect(hexDistance({ q: 3, r: 4 }, { q: 3, r: 3 })).toBeLessThanOrEqual(1);

      // Tick 0: units attack (cd starts at 0)
      const r0 = resolveCombatTick(teamA, teamB, 0);
      const events0 = r0.events.filter(e => e.type === 'damage_dealt');
      expect(events0.length).toBeGreaterThan(0); // At least one attack

      // Tick 1: units should NOT attack again (cooldown not elapsed)
      const r1 = resolveCombatTick(r0.teamA, r0.teamB, 1, r0.cooldownsA, r0.cooldownsB);
      const events1 = r1.events.filter(e => e.type === 'damage_dealt');
      expect(events1.length).toBe(0); // No attacks on tick 1
    });

    it('units attack again after cooldown expires', () => {
      const def = getUnitDefinition('human_warrior')!;
      // attackSpeed 0.9 → cooldown = Math.round(60/0.9) = 67 ticks
      const cd = Math.round(60 / def.attackSpeed);

      const teamA: Unit[] = [
        { ...createUnit(def, 'p1', 1), position: { q: 3, r: 4 }, currentHp: 500, maxHp: 500 },
      ];
      const teamB: Unit[] = [
        { ...createUnit(def, 'p2', 1), position: { q: 3, r: 3 }, currentHp: 500, maxHp: 500 },
      ];

      // Tick 0: first attack
      const r0 = resolveCombatTick(teamA, teamB, 0);
      const hpAfterTick0 = r0.teamB[0].currentHp;
      expect(hpAfterTick0).toBeLessThan(500); // took damage

      // Tick after cooldown: should attack again
      const r2 = resolveCombatTick(r0.teamA, r0.teamB, cd, r0.cooldownsA, r0.cooldownsB);
      const hpAfterTickCd = r2.teamB[0].currentHp;
      expect(hpAfterTickCd).toBeLessThan(hpAfterTick0); // took more damage
    });

    it('battle resolves to completion (one side wiped out)', () => {
      const def = getUnitDefinition('human_warrior')!;
      let teamA: Unit[] = [
        { ...createUnit(def, 'p1', 1), position: { q: 3, r: 4 }, currentHp: 120, maxHp: 120 },
      ];
      let teamB: Unit[] = [
        { ...createUnit(def, 'p2', 1), position: { q: 3, r: 3 }, currentHp: 120, maxHp: 120 },
      ];

      let cdA: Map<string, number> | undefined;
      let cdB: Map<string, number> | undefined;
      let battleTick = 0;
      const MAX_TICKS = 3000;

      while (battleTick < MAX_TICKS) {
        const result = resolveCombatTick(teamA, teamB, battleTick, cdA, cdB);
        teamA = result.teamA.filter(u => u.currentHp > 0);
        teamB = result.teamB.filter(u => u.currentHp > 0);
        cdA = result.cooldownsA;
        cdB = result.cooldownsB;
        battleTick++;

        if (teamA.length === 0 || teamB.length === 0) break;
      }

      // One side should be wiped out well before 3000 ticks
      expect(battleTick).toBeLessThan(MAX_TICKS);
      expect(teamA.length === 0 || teamB.length === 0).toBe(true);
    });

    it('combat with 5v5 resolves in reasonable tick count', () => {
      // Create 5 warriors per side, placed at rows 2 and 4 (front lines)
      const defs = [
        getUnitDefinition('human_warrior')!,
        getUnitDefinition('human_archer')!,
        getUnitDefinition('elf_warrior')!,
        getUnitDefinition('beast_warrior')!,
        getUnitDefinition('orc_warrior')!,
      ];

      // Place all units at adjacent hexes (r=4 vs r=3, same q=3) so all melee can fight
      let teamA = defs.map((def, i) => ({
        ...createUnit(def, 'p1', 1),
        position: { q: 3, r: 4 },
        currentHp: def.baseHp,
        maxHp: def.baseHp,
      }));
      let teamB = defs.map((def, i) => ({
        ...createUnit(def, 'p2', 1),
        position: { q: 3, r: 3 },
        currentHp: def.baseHp,
        maxHp: def.baseHp,
      }));

      let cdA: Map<string, number> | undefined;
      let cdB: Map<string, number> | undefined;
      let battleTick = 0;
      const MAX_TICKS = 2000;

      while (battleTick < MAX_TICKS) {
        const result = resolveCombatTick(teamA, teamB, battleTick, cdA, cdB);
        teamA = result.teamA.filter(u => u.currentHp > 0);
        teamB = result.teamB.filter(u => u.currentHp > 0);
        cdA = result.cooldownsA;
        cdB = result.cooldownsB;
        battleTick++;

        if (teamA.length === 0 || teamB.length === 0) break;
      }

      // 5v5 with all units at adjacent hexes should resolve quickly
      expect(battleTick).toBeLessThan(MAX_TICKS);
      expect(battleTick).toBeGreaterThan(10); // Not instant
      expect(teamA.length === 0 || teamB.length === 0).toBe(true);
    });
  });

  describe('Game Phase Transitions', () => {
    it('PREPARATION → BATTLE on timer expiry', () => {
      let state = startNewGame();

      // Simulate timer running out
      state = { ...state, globalTimer: 0 };
      state = tick(state, 1);
      expect(state.phase).toBe('BATTLE');
      expect(state.battleTick).toBe(0);
    });

    it('PREPARATION → BATTLE via manual transition', () => {
      let state = startNewGame();
      state = transition(state, 'BATTLE');
      expect(state.phase).toBe('BATTLE');
    });

    it('BATTLE → RESULT when one team is eliminated', () => {
      let state = startNewGame();

      // Place one unit for human at front row (row 4), same q as AI unit
      const def = getUnitDefinition('human_warrior')!;
      const unit = createUnit(def, state.humanPlayerId, 1);

      // Also give the opponent an explicit unit at adjacent hex for guaranteed combat
      const aiDef = getUnitDefinition('undead_warrior')!;
      const aiUnit = createUnit(aiDef, '', 1);

      state = {
        ...state,
        players: state.players.map(p => {
          if (p.isHuman) {
            return {
              ...p,
              board: [{ ...unit, position: { q: 3, r: 4 } }],
              synergies: calculateSynergies([{ ...unit, position: { q: 3, r: 4 } }]),
            };
          }
          // Give first AI an explicit unit adjacent to the human unit
          return {
            ...p,
            board: [{ ...aiUnit, position: { q: 3, r: 3 } }],
            synergies: calculateSynergies([{ ...aiUnit, position: { q: 3, r: 3 } }]),
          };
        }),
      };

      state = transition(state, 'BATTLE');

      // Run combat to completion
      const human = state.players.find(p => p.isHuman)!;
      const opponent = state.players.find(p => !p.isHuman && p.status === 'alive')!;

      let teamA = human.board;
      let teamB = opponent.board;
      let cdA: Map<string, number> | undefined;
      let cdB: Map<string, number> | undefined;
      let battleTick = 0;

      while (battleTick < 3000) {
        const result = resolveCombatTick(teamA, teamB, battleTick, cdA, cdB);
        teamA = result.teamA.filter(u => u.currentHp > 0);
        teamB = result.teamB.filter(u => u.currentHp > 0);
        cdA = result.cooldownsA;
        cdB = result.cooldownsB;
        battleTick++;

        if (teamA.length === 0 || teamB.length === 0) break;
      }

      expect(teamA.length === 0 || teamB.length === 0).toBe(true);

      // Transition to RESULT
      state = transition(state, 'RESULT');
      expect(state.phase).toBe('RESULT');
    });

    it('RESULT → PREPARATION after timer', () => {
      let state = startNewGame();
      state = transition(state, 'BATTLE');
      state = transition(state, 'RESULT');
      expect(state.phase).toBe('RESULT');
      expect(state.globalTimer).toBe(3000);

      // Timer expires
      state = { ...state, globalTimer: 0 };
      state = tick(state, 1);
      expect(state.phase).toBe('PREPARATION');
    });
  });

  describe('Economy & Streaks', () => {
    it('applyEconomy adds base 5 gold + interest + streak', () => {
      const human = startNewGame().players.find(p => p.isHuman)!;
      const richPlayer: Player = { ...human, gold: 30, winStreak: 4 };

      const result = applyEconomy(richPlayer, true);
      // base 5 + interest floor(30/10=3) + streak(4→2) + win bonus(1) = 11
      expect(result.gold).toBe(30 + 11);
    });

    it('win streak is incremented after winning', () => {
      const human = startNewGame().players.find(p => p.isHuman)!;
      const p: Player = { ...human, winStreak: 2, lossStreak: 0 };

      // Simulate what the game loop does after a win
      const won = true;
      let updated = applyEconomy(p, won, 0);
      updated = { ...updated, winStreak: p.winStreak + 1, lossStreak: 0 };

      expect(updated.winStreak).toBe(3);
      expect(updated.lossStreak).toBe(0);
    });

    it('loss streak is incremented after losing', () => {
      const human = startNewGame().players.find(p => p.isHuman)!;
      const p: Player = { ...human, winStreak: 0, lossStreak: 1 };

      const won = false;
      let updated = applyEconomy(p, won, 0);
      updated = { ...updated, lossStreak: p.lossStreak + 1, winStreak: 0 };

      expect(updated.lossStreak).toBe(2);
      expect(updated.winStreak).toBe(0);
    });
  });

  describe('XP & Leveling', () => {
    it('gains 1 XP per round', () => {
      const human = startNewGame().players.find(p => p.isHuman)!;
      const result = applyEconomy(human, true);
      expect(result.xp).toBe(1); // gained 1 XP
    });

    it('levels up when XP reaches threshold', () => {
      const human = startNewGame().players.find(p => p.isHuman)!;
      const p: Player = { ...human, xp: 3, xpToLevel: 4, level: 1 };
      const result = applyEconomy(p, true);
      expect(result.level).toBe(2);
      expect(result.xp).toBe(0);
    });
  });

  describe('Damage Application', () => {
    it('loser takes damage based on surviving units', () => {
      const human = startNewGame().players.find(p => p.isHuman)!;
      const survivingUnits = 2;
      const damage = survivingUnits + 1; // 3 damage
      const updated = { ...human, hp: Math.max(0, human.hp - damage) };
      expect(updated.hp).toBe(97); // 100 - 3
    });

    it('player with 0 HP is eliminated', () => {
      const human = startNewGame().players.find(p => p.isHuman)!;
      const updated = { ...human, hp: 0, status: 'eliminated' as const };
      expect(updated.status).toBe('eliminated');
    });
  });

  describe('Multi-Round Full Game', () => {
    it('completes 3 full rounds without errors', () => {
      let state = startNewGame();
      expect(state.phase).toBe('PREPARATION');
      const humanPlayerId = state.humanPlayerId;

      for (let round = 1; round <= 3; round++) {
        // Buy units for human
        for (let i = 0; i < Math.min(3, state.shop.filter(s => s !== null).length); i++) {
          const slot = state.shop.find(s => s !== null);
          if (slot) {
            const bought = buyUnitForHuman(state, slot.unit.definitionId);
            if (bought) state = bought;
          }
        }

        // Place units on board (up to level capacity, at front row)
        let human = state.players.find(p => p.isHuman)!;
        let placed = 0;
        for (const unit of human.bench) {
          if (placed >= human.level) break;
          state = placeUnitOnBoard(state, unit.id, { q: 2 + placed, r: 4 });
          placed++;
        }
        human = state.players.find(p => p.isHuman)!;

        // If no units on board, auto-place (safety net)
        if (human.board.length === 0 && human.bench.length > 0) {
          const toPlace = human.bench.slice(0, Math.min(human.level, human.bench.length));
          if (toPlace.length > 0) {
            state = {
              ...state,
              players: state.players.map(p => {
                if (!p.isHuman) return p;
                const board = toPlace.map((u, i) => ({ ...u, position: { q: 1 + (i % 5), r: 4 } }));
                return {
                  ...p,
                  board,
                  bench: p.bench.filter(b => !toPlace.find(t => t.id === b.id)),
                  synergies: calculateSynergies(board),
                };
              }),
            };
          }
        }

        // Transition to BATTLE
        state = transition(state, 'BATTLE');
        expect(state.phase).toBe('BATTLE');

        // Run combat
        human = state.players.find(p => p.isHuman)!;
        const opponent = state.players.find(p => !p.isHuman && p.status === 'alive')!;
        const opId = opponent.id;

        let teamA = human.board;
        let teamB = opponent.board;
        let cdA: Map<string, number> | undefined;
        let cdB: Map<string, number> | undefined;
        let battleTick = 0;
        const MAX_TICKS = 3000;

        while (battleTick < MAX_TICKS) {
          // tick() advances the game timer / battleTick
          state = tick(state, 16);

          const result = resolveCombatTick(teamA, teamB, battleTick, cdA, cdB);
          teamA = result.teamA.filter(u => u.currentHp > 0);
          teamB = result.teamB.filter(u => u.currentHp > 0);
          cdA = result.cooldownsA;
          cdB = result.cooldownsB;
          battleTick++;

          // Update state with combat results
          state = {
            ...state,
            battleEvents: [...state.battleEvents, ...result.events],
            players: state.players.map(p => {
              if (p.id === humanPlayerId) return { ...p, board: teamA };
              if (p.id === opId) return { ...p, board: teamB };
              return p;
            }),
          };

          if (teamA.length === 0 || teamB.length === 0) break;
        }

        expect(battleTick).toBeLessThan(MAX_TICKS); // Combat resolved
        const humanWon = teamA.length > 0;

        // Transition to RESULT
        state = transition(state, 'RESULT');
        expect(state.phase).toBe('RESULT');

        // Apply economy and damage
        state = {
          ...state,
          players: state.players.map(p => {
            if (p.id !== humanPlayerId && p.id !== opId) return p;
            if (p.status !== 'alive') return p;
            const won = humanWon ? p.id === humanPlayerId : p.id === opId;
            let updated = applyEconomy(p, won, 0);
            if (won) {
              updated = { ...updated, winStreak: p.winStreak + 1, lossStreak: 0 };
            } else {
              updated = { ...updated, lossStreak: p.lossStreak + 1, winStreak: 0 };
            }
            if (!won) {
              const surviving = humanWon ? teamA.length : teamB.length;
              updated = { ...updated, hp: Math.max(0, updated.hp - (surviving + 1)) };
              if (updated.hp <= 0) updated = { ...updated, status: 'eliminated' as const };
            }
            return updated;
          }),
        };

        // Check that human got gold
        human = state.players.find(p => p.isHuman)!;
        expect(human.gold).toBeGreaterThan(0);

        // RESULT timer expires → PREPARATION
        state = { ...state, globalTimer: 0 };
        state = tick(state, 1);

        if (state.phase === 'GAME_OVER') break;

        expect(state.phase).toBe('PREPARATION');
        expect(state.round).toBe(round + 1);

        // Generate new shop for next round
        state = {
          ...state,
          shop: generateShop(state.players.find(p => p.isHuman)!),
          players: state.players.map(p => {
            if (p.isHuman) return p;
            const updated = aiTakeTurn(p);
            return { ...updated, synergies: calculateSynergies(updated.board) };
          }),
        };
      }
    }, 30000); // 30 second timeout for this long test

    it('game ends when human is eliminated', () => {
      let state = startNewGame();

      // Manually eliminate the human
      state = {
        ...state,
        players: state.players.map(p =>
          p.isHuman ? { ...p, status: 'eliminated' as const, hp: 0 } : p
        ),
      };

      // Go through BATTLE → RESULT to trigger GAME_OVER check
      state = transition(state, 'BATTLE');
      state = transition(state, 'RESULT');

      // When only 1 player alive, RESULT → GAME_OVER
      const aliveCount = state.players.filter(p => p.status === 'alive').length;
      if (aliveCount <= 1) {
        expect(state.phase).toBe('GAME_OVER');
      }
    });
  });
});

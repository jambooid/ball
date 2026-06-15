import { useEffect, useRef, useCallback, useState } from 'react';
import {
  createInitialState, transition, tick, generateShop,
  aiTakeTurn, applyEconomy, resolveCombatTick, calculateSynergies,
  moveUnitsTowardEnemy, getLevelXpRequirement,
} from '@ball/engine';
import type { GameState, HexCoord } from '@ball/engine';
import { useGameStore } from '../stores/gameStore';

/**
 * Place a unit from the human player's bench onto a board hex.
 * If the hex is occupied, swap the units.
 */
function placeUnitOnBoard(state: GameState, unitId: string, hex: HexCoord): GameState {
  const human = state.players.find(p => p.isHuman);
  if (!human || human.level === 0) return state;

  // Find the unit on bench or board
  const onBench = human.bench.find(u => u.id === unitId);
  const onBoard = human.board.find(u => u.id === unitId);
  const unit = onBench || onBoard;
  if (!unit) return state;

  // Check if target hex already has a unit
  const existingAtHex = human.board.find(
    u => u.position && u.position.q === hex.q && u.position.r === hex.r && u.id !== unitId
  );

  let newBoard = [...human.board];
  let newBench = [...human.bench];

  if (onBench) {
    // Moving from bench to board — check capacity
    if (newBoard.length >= human.level && !existingAtHex) return state;
    // Remove from bench
    newBench = newBench.filter(u => u.id !== unitId);

    if (existingAtHex) {
      // Swap: bench unit goes to hex, existing unit goes to bench
      newBoard = newBoard.filter(u => u.id !== existingAtHex!.id);
      newBoard.push({ ...unit, position: { ...hex } });
      newBench.push({ ...existingAtHex, position: null });
    } else {
      newBoard.push({ ...unit, position: { ...hex } });
    }
  } else if (onBoard) {
    // Moving within board — just update position
    if (existingAtHex) {
      // Swap positions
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
 * Remove a unit from the human player's board back to bench.
 */
function removeUnitFromBoard(state: GameState, unitId: string): GameState {
  const human = state.players.find(p => p.isHuman);
  if (!human) return state;

  const unit = human.board.find(u => u.id === unitId);
  if (!unit) return state;

  if (human.bench.length >= 8) return state; // bench full

  return {
    ...state,
    players: state.players.map(p => {
      if (p.id !== human.id) return p;
      return {
        ...p,
        board: p.board.filter(u => u.id !== unitId),
        bench: [...p.bench, { ...unit, position: null }],
        synergies: calculateSynergies(p.board.filter(u => u.id !== unitId)),
      };
    }),
  };
}

export function useGameEngine() {
  const setGameState = useGameStore((s) => s.setGameState);
  const gameState = useGameStore((s) => s.gameState);
  const rafRef = useRef<number>(0);
  const engineRef = useRef<GameState | null>(null);
  // Persist combat cooldowns across ticks
  const cooldownsRef = useRef<{
    a: Map<string, number>;
    b: Map<string, number>;
    moveA: Map<string, number>;
    moveB: Map<string, number>;
  }>({ a: new Map(), b: new Map(), moveA: new Map(), moveB: new Map() });

  const tickCountRef = useRef(0);
  // Separate React state to force re-renders even if Zustand subscription fails
  const [, setTick] = useState(0);

  const init = useCallback((initialState?: GameState) => {
    let state = initialState;
    if (!state) {
      state = createInitialState();
      state = transition(state, 'PREPARATION');
      state = { ...state, shop: generateShop(state.players[0]) };
      state = {
        ...state,
        players: state.players.map(p => !p.isHuman ? aiTakeTurn(p) : p),
      };
    }
    // Calculate initial synergies for each player
    state = {
      ...state,
      players: state.players.map(p => ({
        ...p,
        synergies: calculateSynergies(p.board),
      })),
    };
    engineRef.current = state;
    setGameState(state);
  }, [setGameState]);

  const loop = useCallback((timestamp: number) => {
    try {
    tickCountRef.current++;

    // Sync from Zustand store — components like ShopPanel write directly to it
    const storeState = useGameStore.getState().gameState;
    if (storeState && storeState !== engineRef.current) {
      engineRef.current = storeState;
    }
    const state = engineRef.current;
    if (!state || state.phase === 'GAME_OVER') return;

    const delta = 16;
    let next = tick(state, delta);

    // Only run AI turns when FIRST entering PREPARATION (not every tick)
    if (next.phase === 'PREPARATION' && state.phase !== 'PREPARATION') {
      next = {
        ...next,
        shop: generateShop(next.players.find(p => p.isHuman)!),
        players: next.players.map(p => {
          if (p.isHuman) return p;
          const updated = aiTakeTurn(p);
          return { ...updated, synergies: calculateSynergies(updated.board) };
        }),
      };
    }

    // During BATTLE, resolve combat
    if (next.phase === 'BATTLE') {
      const human = next.players.find(p => p.isHuman)!;
      // Skip battle if human is already eliminated
      if (human.status === 'eliminated') {
        next = transition(next, 'RESULT');
      } else {
      const opponent = next.players.find(p => !p.isHuman && p.status === 'alive');
      if (!opponent) {
        next = transition(next, 'RESULT');
      } else {
        // Auto-place human bench units onto board ONLY if board is completely empty
        let humanBoard = human.board;
        if (humanBoard.length === 0 && human.bench.length > 0) {
          const toPlace = human.bench.slice(0, Math.min(human.level, human.bench.length));
          humanBoard = toPlace.map((u, i) => ({
            ...u,
            position: { q: 1 + (i % 5), r: 4 },
          }));
          next = {
            ...next,
            players: next.players.map(p => {
              if (p.id !== human.id) return p;
              return {
                ...p,
                board: humanBoard,
                bench: p.bench.filter(b => !toPlace.find(t => t.id === b.id)),
                synergies: calculateSynergies(humanBoard),
              };
            }),
          };
        }

        const hBoard = next.players.find(p => p.id === human.id)!.board;
        const oBoard = opponent.board;
        if (hBoard.length > 0 && oBoard.length > 0) {
          // Reset cooldowns at battle start
          if (state.phase !== 'BATTLE') {
            cooldownsRef.current = { a: new Map(), b: new Map(), moveA: new Map(), moveB: new Map() };
          }

          // ── Phase 1: Movement (independent cooldown; units in range stay put) ──
          const moveA = moveUnitsTowardEnemy(
            hBoard, oBoard, cooldownsRef.current.moveA, next.battleTick,
          );
          const moveB = moveUnitsTowardEnemy(
            oBoard, hBoard, cooldownsRef.current.moveB, next.battleTick,
          );
          cooldownsRef.current.moveA = moveA.cooldowns;
          cooldownsRef.current.moveB = moveB.cooldowns;

          // ── Phase 2: Combat (units attack if in range and attack cooldown elapsed) ──
          const result = resolveCombatTick(
            moveA.moved, moveB.moved, next.battleTick,
            cooldownsRef.current.a, cooldownsRef.current.b,
          );
          // Persist cooldowns for next tick
          cooldownsRef.current.a = result.cooldownsA;
          cooldownsRef.current.b = result.cooldownsB;

          next = {
            ...next,
            battleEvents: [...next.battleEvents, ...result.events],
            players: next.players.map(p => {
              if (p.id === human.id) return { ...p, board: result.teamA.filter(u => u.currentHp > 0) };
              if (p.id === opponent.id) return { ...p, board: result.teamB.filter(u => u.currentHp > 0) };
              return p;
            }),
          };
          // Check win condition
          const aAlive = result.teamA.filter(u => u.currentHp > 0).length;
          const bAlive = result.teamB.filter(u => u.currentHp > 0).length;
          if (aAlive === 0 || bAlive === 0 || next.battleTick > 1800) {
            const humanWon = aAlive > 0;
            next = transition(next, 'RESULT');
            next = {
              ...next,
              players: next.players.map(p => {
                // Only the two combatants get economy/damage
                if (p.id !== human.id && p.id !== opponent.id) {
                  // Non-combatant: no change to economy
                  return p;
                }
                if (p.status !== 'alive') return p;
                const won = humanWon ? p.id === human.id : p.id === opponent.id;
                let updated = applyEconomy(p, won, 0);
                // Update streaks
                if (won) {
                  updated = { ...updated, winStreak: p.winStreak + 1, lossStreak: 0 };
                } else {
                  updated = { ...updated, lossStreak: p.lossStreak + 1, winStreak: 0 };
                }
                // Apply damage to loser
                if (!won) {
                  const surviving = humanWon ? aAlive : bAlive;
                  const dmg = surviving + 1;
                  updated = { ...updated, hp: Math.max(0, updated.hp - dmg) };
                  if (updated.hp <= 0) updated = { ...updated, status: 'eliminated' as const };
                }
                return updated;
              }),
            };
          }
        } else {
          next = transition(next, 'RESULT');
        }
      }
      }
    }

    // Every alive player gains +1 XP per round (entering RESULT)
    if (next.phase === 'RESULT' && state.phase !== 'RESULT') {
      next = {
        ...next,
        players: next.players.map(p => {
          if (p.status !== 'alive') return { ...p, synergies: calculateSynergies(p.board) };
          let { level, xpToLevel } = p;
          let xp = p.xp + 1;
          while (xp >= xpToLevel && level < 10) {
            xp -= xpToLevel;
            level += 1;
            xpToLevel = getLevelXpRequirement(level);
          }
          return {
            ...p,
            xp,
            level,
            xpToLevel,
            synergies: calculateSynergies(p.board),
          };
        }),
      };
    }

    engineRef.current = next;
    setGameState(next);
    setTick(tickCountRef.current); // force React re-render as safety net

    rafRef.current = requestAnimationFrame(loop);
    } catch (err) {
      console.error('Game loop error:', err);
      rafRef.current = requestAnimationFrame(loop);
    }
  }, [setGameState]);

  useEffect(() => {
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, []);

  // Board placement actions exposed to UI
  const placeUnit = useCallback((unitId: string, hex: HexCoord) => {
    const state = engineRef.current;
    if (!state || state.phase !== 'PREPARATION') return;
    const next = placeUnitOnBoard(state, unitId, hex);
    engineRef.current = next;
    setGameState(next);
  }, [setGameState]);

  const removeUnit = useCallback((unitId: string) => {
    const state = engineRef.current;
    if (!state || state.phase !== 'PREPARATION') return;
    const next = removeUnitFromBoard(state, unitId);
    engineRef.current = next;
    setGameState(next);
  }, [setGameState]);

  return { init, loop, gameState, placeUnit, removeUnit };
}

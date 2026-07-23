import { useEffect, useRef, useCallback, useState } from 'react';
import {
  createInitialState, transition, tick, generateShop,
  aiTakeTurn, applyEconomy, resolveCombatTick, calculateSynergies,
  moveUnitsTowardEnemy, getLevelXpRequirement, applySynergyBonuses,
  calculateIncome, selectHumanOpponent, resolveAiVsAiBattle, pairPlayers,
} from '@ball/engine';
import type { GameState, HexCoord, Unit } from '@ball/engine';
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

  // Save pre-battle board state so units respawn after combat
  const preBattleRef = useRef<{
    humanBoard: Unit[];
    humanBench: Unit[];
    opponentId: string;
    opponentBoard: Unit[];
  } | null>(null);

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
      // Select opponent with rotation — prefer not to face same one twice in a row
      const opponent = selectHumanOpponent(human, next.players);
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
          // Save pre-battle boards on first tick so we can restore after combat.
          // Use !preBattleRef.current instead of state.phase !== 'BATTLE' because
          // when End Turn is clicked, the Zustand store transitions to BATTLE first,
          // then the loop syncs engineRef ← store, so state.phase is already BATTLE.
          const isFirstBattleTick = !preBattleRef.current;
          if (isFirstBattleTick) {
            cooldownsRef.current = { a: new Map(), b: new Map(), moveA: new Map(), moveB: new Map() };

            // Use the current human bench from next (may have been auto-placed),
            // not the stale `human` variable captured before auto-place.
            const currentHuman = next.players.find(p => p.id === human.id)!;

            // Save UNBUFFED originals so restored units keep base stats.
            // Synergy bonuses are applied to combat copies only, preventing
            // stat stacking across rounds.
            preBattleRef.current = {
              humanBoard: hBoard.map(u => ({ ...u, position: u.position ? { ...u.position } : null })),
              humanBench: currentHuman.bench.map(u => ({ ...u, position: null })),
              opponentId: opponent.id,
              opponentBoard: oBoard.map(u => ({ ...u, position: u.position ? { ...u.position } : null })),
            };
          }

          // ── Run combat ──
          // First tick: create synergy-buffed copies fresh from base stats.
          // Later ticks: reuse the ongoing combat state stored in player boards.
          // Compute synergy effects from the actual combat boards
          // (not player.synergies, which may be stale if auto-place fired)
          const humanSynergyEffects = calculateSynergies(hBoard).map(s => s.threshold.effect);
          const oppSynergyEffects = calculateSynergies(oBoard).map(s => s.threshold.effect);
          let teamA = isFirstBattleTick
            ? hBoard.map(u =>
                applySynergyBonuses(
                  { ...u, position: u.position ? { ...u.position } : null },
                  humanSynergyEffects,
                ))
            : hBoard;
          let teamB = isFirstBattleTick
            ? oBoard.map(u =>
                applySynergyBonuses(
                  { ...u, position: u.position ? { ...u.position } : null },
                  oppSynergyEffects,
                ))
            : oBoard;

          // Phase 1: Movement
          const moveA = moveUnitsTowardEnemy(
            teamA, teamB, cooldownsRef.current.moveA, next.battleTick,
          );
          const moveB = moveUnitsTowardEnemy(
            teamB, teamA, cooldownsRef.current.moveB, next.battleTick,
          );
          cooldownsRef.current.moveA = moveA.cooldowns;
          cooldownsRef.current.moveB = moveB.cooldowns;

          // Phase 2: Combat
          const result = resolveCombatTick(
            moveA.moved, moveB.moved, next.battleTick,
            cooldownsRef.current.a, cooldownsRef.current.b,
          );
          cooldownsRef.current.a = result.cooldownsA;
          cooldownsRef.current.b = result.cooldownsB;

          teamA = result.teamA.filter(u => u.currentHp > 0);
          teamB = result.teamB.filter(u => u.currentHp > 0);

          // Update running combat state for next tick (used by movement/cooldown refs)
          // Store combat state in a temporary location so movement picks up new positions
          next = {
            ...next,
            battleEvents: [...next.battleEvents, ...result.events],
            // Store combat boards temporarily on the player for this tick only
            players: next.players.map(p => {
              if (p.id === human.id) return { ...p, board: teamA };
              if (p.id === opponent.id) return { ...p, board: teamB };
              return p;
            }),
          };

          // Check win condition
          const aAlive = teamA.length;
          const bAlive = teamB.length;
          if (aAlive === 0 || bAlive === 0 || next.battleTick > 1800) {
            const humanWon = aAlive > 0;
            next = transition(next, 'RESULT');

            next = {
              ...next,
              players: next.players.map(p => {
                // Only the two combatants get economy/damage
                if (p.id !== human.id && p.id !== opponent.id) {
                  return p;
                }
                if (p.status !== 'alive') return p;
                const won = humanWon ? p.id === human.id : p.id === opponent.id;
                let updated = applyEconomy(p, won, 0);
                if (won) {
                  updated = { ...updated, winStreak: p.winStreak + 1, lossStreak: 0 };
                } else {
                  updated = { ...updated, lossStreak: p.lossStreak + 1, winStreak: 0 };
                }
                if (!won) {
                  const surviving = humanWon ? aAlive : bAlive;
                  const dmg = surviving + 1;
                  updated = { ...updated, hp: Math.max(0, updated.hp - dmg) };
                  if (updated.hp <= 0) updated = { ...updated, status: 'eliminated' as const };
                }
                // Track opponent for rotation
                updated = {
                  ...updated,
                  lastOpponentId: p.id === human.id ? opponent.id : human.id,
                };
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

    // On entering RESULT: restore pre-battle boards (all BATTLE→RESULT paths)
    if (next.phase === 'RESULT' && state.phase !== 'RESULT') {
      const pre = preBattleRef.current;
      if (pre) {
        const humanId = next.players.find(p => p.isHuman)?.id;
        next = {
          ...next,
          players: next.players.map(p => {
            if (p.id === humanId) {
              return { ...p, board: pre.humanBoard, bench: pre.humanBench };
            }
            if (p.id === pre.opponentId) {
              return { ...p, board: pre.opponentBoard };
            }
            return p;
          }),
        };
        preBattleRef.current = null;
      }

      // ── Resolve AI vs AI battles ──
      // Pair up all alive AI players into matches and resolve instantly.
      const humanId = next.players.find(p => p.isHuman)?.id;
      const humanOpponentId = pre?.opponentId;
      // Only mark as combatants if a battle actually happened (preBattleRef was saved)
      const combatantIds = new Set<string>();
      if (pre) {
        if (humanId) combatantIds.add(humanId);
        if (humanOpponentId) combatantIds.add(humanOpponentId);
      }

      // Get AI players not already in the human's battle
      const remainingAiPlayers = next.players.filter(
        p => !p.isHuman && p.status === 'alive' && p.id !== humanOpponentId,
      );

      if (remainingAiPlayers.length >= 2) {
        const aiPairs = pairPlayers(remainingAiPlayers);
        for (const [aiA, aiB] of aiPairs) {
          if (!aiB) continue; // bye — no opponent
          const aiResult = resolveAiVsAiBattle(aiA, aiB);
          combatantIds.add(aiResult.winnerId);
          combatantIds.add(aiResult.loserId);

          next = {
            ...next,
            players: next.players.map(p => {
              if (p.id === aiResult.winnerId) return aiResult.winner;
              if (p.id === aiResult.loserId) return aiResult.loser;
              return p;
            }),
          };
        }
      }

      // Gold + XP for all alive players every round
      next = {
        ...next,
        players: next.players.map(p => {
          if (p.status !== 'alive') return { ...p, synergies: calculateSynergies(p.board) };

          let gold = p.gold;
          // Combatants already got full economy (gold + XP) in the BATTLE block.
          // Non-combatants get base income here so they can buy units.
          if (!combatantIds.has(p.id)) {
            gold += calculateIncome(p, false);
          }

          let { level, xpToLevel } = p;
          let xp = p.xp + 1;
          while (xp >= xpToLevel && level < 10) {
            xp -= xpToLevel;
            level += 1;
            xpToLevel = getLevelXpRequirement(level);
          }
          return {
            ...p,
            gold,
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

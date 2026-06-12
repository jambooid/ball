import { useEffect, useRef, useCallback } from 'react';
import {
  createInitialState, transition, tick, generateShop,
  aiTakeTurn, applyEconomy, resolveCombatTick, calculateSynergies,
} from '@ball/engine';
import type { GameState } from '@ball/engine';
import { useGameStore } from '../stores/gameStore';

export function useGameEngine() {
  const setGameState = useGameStore((s) => s.setGameState);
  const gameState = useGameStore((s) => s.gameState);
  const rafRef = useRef<number>(0);
  const engineRef = useRef<GameState | null>(null);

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
    const state = engineRef.current;
    if (!state || state.phase === 'GAME_OVER') return;

    const delta = 16;
    let next = tick(state, delta);

    // During PREPARATION, let AI take turns
    if (next.phase === 'PREPARATION' && next !== state) {
      next = {
        ...next,
        players: next.players.map(p => !p.isHuman ? aiTakeTurn(p) : p),
      };
    }

    // During BATTLE, resolve combat
    if (next.phase === 'BATTLE') {
      const human = next.players.find(p => p.isHuman)!;
      const opponent = next.players.find(p => !p.isHuman && p.status === 'alive');
      if (!opponent) {
        next = transition(next, 'RESULT');
      } else if (human.board.length > 0 && opponent.board.length > 0) {
        const result = resolveCombatTick(human.board, opponent.board, next.battleTick);
        next = {
          ...next,
          battleEvents: [...next.battleEvents, ...result.events],
          players: next.players.map(p => {
            if (p.id === human.id) return { ...p, board: result.teamA.filter(u => u.currentHp > 0) };
            if (p.id === opponent.id) return { ...p, board: result.teamB.filter(u => u.currentHp > 0) };
            return p;
          }),
        };
        // Check win
        if (result.teamA.filter(u => u.currentHp > 0).length === 0 ||
            result.teamB.filter(u => u.currentHp > 0).length === 0 ||
            next.battleTick > 1800) {
          const humanWon = result.teamA.filter(u => u.currentHp > 0).length > 0;
          next = transition(next, 'RESULT');
          // Apply economy
          next = {
            ...next,
            players: next.players.map(p => {
              if (p.status !== 'alive') return p;
              const won = humanWon ? p.id === human.id : p.id !== human.id;
              const creepGold = 0; // simplified — no creep rounds in MVP
              let updated = applyEconomy(p, won, creepGold);
              // Apply HP damage to loser: surviving units + level
              if (!won) {
                const winner = humanWon ? human : opponent;
                const survivingCount = humanWon ? result.teamA.filter(u => u.currentHp > 0).length : result.teamB.filter(u => u.currentHp > 0).length;
                const damage = survivingCount + 1;
                updated = { ...updated, hp: Math.max(0, updated.hp - damage) };
                if (updated.hp <= 0) updated = { ...updated, status: 'eliminated' };
              }
              return { ...updated, lastOpponentId: won ? null : (humanWon ? opponent.id : human.id) };
            }),
          };
          // Recalc synergies
          next = {
            ...next,
            players: next.players.map(p => ({
              ...p,
              synergies: calculateSynergies(p.board),
            })),
          };
        }
      } else {
        next = transition(next, 'RESULT');
      }
    }

    // Auto-advance from RESULT
    if (next.phase === 'RESULT' && next.globalTimer <= 0) {
      // Already handled by tick
    }

    engineRef.current = next;
    setGameState(next);

    rafRef.current = requestAnimationFrame(loop);
    } catch (err) {
      console.error('Game loop error:', err);
      rafRef.current = requestAnimationFrame(loop);
    }
  }, [setGameState]);

  useEffect(() => {
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, []);

  return { init, loop, gameState };
}

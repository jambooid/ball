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
      const opponent = next.players.find(p => !p.isHuman && p.status === 'alive');
      if (!opponent) {
        next = transition(next, 'RESULT');
      } else {
        // Auto-place human bench units onto board if board is empty
        let humanBoard = human.board;
        if (humanBoard.length === 0 && human.bench.length > 0) {
          const toPlace = human.bench.slice(0, Math.min(human.level, human.bench.length));
          humanBoard = toPlace.map((u, i) => ({
            ...u,
            position: { q: 1 + (i % 5), r: 4 + Math.floor(i / 5) },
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
          const result = resolveCombatTick(hBoard, oBoard, next.battleTick);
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
                if (p.status !== 'alive') return p;
                const won = humanWon ? p.id === human.id : p.id !== human.id;
                let updated = applyEconomy(p, won, 0);
                if (!won) {
                  const surviving = humanWon ? aAlive : bAlive;
                  const dmg = surviving + 1;
                  updated = { ...updated, hp: Math.max(0, updated.hp - dmg) };
                  if (updated.hp <= 0) updated = { ...updated, status: 'eliminated' };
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

    // Recalc synergies after any state change
    if (next.phase === 'RESULT' && state.phase !== 'RESULT') {
      next = {
        ...next,
        players: next.players.map(p => ({
          ...p,
          synergies: calculateSynergies(p.board),
        })),
      };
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

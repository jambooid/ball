import { useCallback, useRef } from 'react';
import type { GameState } from '@ball/engine';
import { useGameStore } from '../stores/gameStore';

// Stub — full implementation in Task 17
export function useGameEngine() {
  const setGameState = useGameStore((s) => s.setGameState);

  const init = useCallback(() => {
    // Full init logic in Task 17
  }, []);

  const loop = useCallback((timestamp: number) => {
    // Full game loop in Task 17
  }, []);

  return { init, loop };
}

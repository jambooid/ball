import { create } from 'zustand';
import type { GameState } from '@ball/engine';

interface GameStore {
  gameState: GameState | null;
  setGameState: (gs: GameState) => void;
}

export const useGameStore = create<GameStore>((set) => ({
  gameState: null,
  setGameState: (gameState) => set({ gameState }),
}));

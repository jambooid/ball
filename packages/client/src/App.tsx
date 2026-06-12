import { useState } from 'react';
import LobbyScreen from './ui/LobbyScreen';
import GameScreen from './ui/GameScreen';
import type { GameState } from '@ball/engine';

export default function App() {
  const [gameState, setGameState] = useState<GameState | null>(null);

  if (!gameState) {
    return <LobbyScreen onStart={(gs: GameState) => setGameState(gs)} />;
  }

  return <GameScreen gameState={gameState} />;
}

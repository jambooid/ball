import type { GameState } from '@ball/engine';
import { useGameEngine } from '../engine-bridge/useGameEngine';
import { useEffect } from 'react';

interface Props {
  gameState: GameState;
}

// Stub — full implementation in Task 21
export default function GameScreen({ gameState: initial }: Props) {
  const { init, loop } = useGameEngine();

  useEffect(() => {
    init();
    const raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', flexDirection: 'column', gap: 16 }}>
      <h2 style={{ color: '#e94560' }}>Round {initial.round} — {initial.phase}</h2>
      <div style={{ color: '#aaa' }}>Board and UI coming in later tasks...</div>
    </div>
  );
}

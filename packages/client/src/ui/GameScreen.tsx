import type { GameState } from '@ball/engine';
import { useGameEngine } from '../engine-bridge/useGameEngine';
import { useGameStore } from '../stores/gameStore';
import { useEffect } from 'react';
import TopBar from './TopBar';
import PixiBoard from '../board/PixiBoard';
import ThreeBoard from '../board3d/ThreeBoard';
import SynergyPanel from './SynergyPanel';
import ShopPanel from './ShopPanel';
import BenchBar from './BenchBar';
import UnitInfoPanel from './UnitInfoPanel';
import BattleLog from './BattleLog';

interface Props { gameState: GameState; }

// Change to true to use 3D rendering (experimental)
const USE_3D = false;

export default function GameScreen({ gameState: initial }: Props) {
  const { init, loop, placeUnit, removeUnit } = useGameEngine();
  const gameState = useGameStore((s) => s.gameState);

  useEffect(() => {
    init(initial);
    const raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const isGameOver = gameState?.phase === 'GAME_OVER';
  const human = gameState?.players.find(p => p.isHuman);
  const humanEliminated = human?.status === 'eliminated';
  const aliveCount = gameState?.players.filter(p => p.status === 'alive').length ?? 0;

  const BoardComponent = USE_3D ? ThreeBoard : PixiBoard;

  return (
    <div style={{ display: 'grid', gridTemplateRows: 'auto 1fr auto', gridTemplateColumns: '1fr 280px', minHeight: '100vh' }}>
      <div style={{ gridColumn: '1 / -1' }}><TopBar /></div>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
        <BoardComponent onPlaceUnit={placeUnit} />
        <BenchBar />
      </div>
      <div style={{ overflow: 'auto', padding: 8, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <UnitInfoPanel onRemoveUnit={removeUnit} />
        <SynergyPanel />
        <BattleLog />
      </div>
      <div style={{ gridColumn: '1 / -1' }}><ShopPanel /></div>

      {/* Game Over Overlay */}
      {isGameOver && (
        <div style={{
          position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh',
          background: 'rgba(0,0,0,0.8)', display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center', zIndex: 1000, gap: 16,
        }}>
          <h1 style={{ fontSize: 48, color: humanEliminated ? '#e74c3c' : '#ffd700' }}>
            {humanEliminated ? '💀 Defeat' : '🏆 Victory!'}
          </h1>
          <p style={{ color: '#aaa', fontSize: 18 }}>
            {humanEliminated
              ? `You placed #${aliveCount + 1}`
              : 'You are the last one standing!'}
          </p>
          <p style={{ color: '#666', fontSize: 14 }}>Refresh the page to play again</p>
        </div>
      )}
    </div>
  );
}

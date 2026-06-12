import type { GameState } from '@ball/engine';
import { useGameEngine } from '../engine-bridge/useGameEngine';
import { useEffect } from 'react';
import TopBar from './TopBar';
import PixiBoard from '../board/PixiBoard';
import SynergyPanel from './SynergyPanel';
import ShopPanel from './ShopPanel';
import BenchBar from './BenchBar';
import UnitInfoPanel from './UnitInfoPanel';

interface Props { gameState: GameState; }

export default function GameScreen({ gameState: initial }: Props) {
  const { init, loop, placeUnit, removeUnit } = useGameEngine();

  useEffect(() => {
    init(initial);
    const raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div style={{ display: 'grid', gridTemplateRows: 'auto 1fr auto', gridTemplateColumns: '1fr 280px', height: '100vh' }}>
      <div style={{ gridColumn: '1 / -1' }}><TopBar /></div>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
        <PixiBoard onPlaceUnit={placeUnit} />
        <BenchBar />
      </div>
      <div style={{ overflow: 'auto', padding: 8, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <UnitInfoPanel onRemoveUnit={removeUnit} />
        <SynergyPanel />
      </div>
      <div style={{ gridColumn: '1 / -1' }}><ShopPanel /></div>
    </div>
  );
}

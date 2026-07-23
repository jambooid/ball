import { useRef, useEffect, useCallback } from 'react';
import { useGameStore } from '../stores/gameStore';
import { useBoardStore } from '../stores/boardStore';
import { ThreeRenderer } from './ThreeRenderer';
import type { HexCoord } from '@ball/engine';

interface Props {
  onPlaceUnit: (unitId: string, hex: HexCoord) => void;
}

// Track time for animations
let lastTime = 0;

export default function ThreeBoard({ onPlaceUnit }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<ThreeRenderer | null>(null);

  const gameState = useGameStore((s) => s.gameState);
  const selectedUnitId = useBoardStore((s) => s.selectedUnitId);
  const selectUnit = useBoardStore((s) => s.selectUnit);

  // Initialize renderer
  useEffect(() => {
    if (!canvasRef.current) return;

    const canvas = canvasRef.current;
    const renderer = new ThreeRenderer(canvas);

    renderer.init().then(() => {
      rendererRef.current = renderer;
      // Initial render
      if (gameState) {
        const now = performance.now();
        const delta = 1 / 60;
        lastTime = now;
        renderer.render(gameState, selectedUnitId, delta);
      }
    });

    return () => {
      renderer.destroy();
      rendererRef.current = null;
    };
  }, []);

  // Render ONLY when gameState changes (like PixiBoard)
  useEffect(() => {
    if (rendererRef.current && gameState) {
      const now = performance.now();
      const delta = lastTime ? (now - lastTime) / 1000 : 1 / 60;
      lastTime = now;
      rendererRef.current.render(gameState, selectedUnitId, Math.min(delta, 0.1));
    }
  }, [gameState, selectedUnitId]);

  // Handle canvas clicks
  const handleClick = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!rendererRef.current || !gameState || gameState.phase !== 'PREPARATION') return;

    const hex = rendererRef.current.screenToHex(e.clientX, e.clientY);
    if (!hex) return;

    const human = gameState.players.find(p => p.isHuman);
    const clickedUnit = human?.board.find(
      u => u.position && u.position.q === hex.q && u.position.r === hex.r
    );

    if (selectedUnitId) {
      // Place the selected unit
      onPlaceUnit(selectedUnitId, hex);
      selectUnit(null);
    } else if (clickedUnit) {
      // Select the clicked unit
      selectUnit(clickedUnit.id);
    }
  }, [gameState, selectedUnitId, onPlaceUnit, selectUnit]);

  return (
    <canvas
      ref={canvasRef}
      width={560}
      height={560}
      style={{ borderRadius: 8, cursor: 'pointer' }}
      onClick={handleClick}
    />
  );
}

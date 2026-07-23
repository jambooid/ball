import { useRef, useEffect, useCallback } from 'react';
import { useGameStore } from '../stores/gameStore';
import { useBoardStore } from '../stores/boardStore';
import { ThreeRenderer } from './ThreeRenderer';
import type { HexCoord } from '@ball/engine';

interface Props {
  onPlaceUnit: (unitId: string, hex: HexCoord) => void;
}

export default function ThreeBoard({ onPlaceUnit }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<ThreeRenderer | null>(null);
  const frameRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(0);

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
    });

    return () => {
      if (frameRef.current) {
        cancelAnimationFrame(frameRef.current);
      }
      renderer.destroy();
      rendererRef.current = null;
    };
  }, []);

  // Animation loop for smooth 3D rendering
  useEffect(() => {
    if (!rendererRef.current) return;

    const animate = (time: number) => {
      const delta = lastTimeRef.current ? (time - lastTimeRef.current) / 1000 : 1 / 60;
      lastTimeRef.current = time;

      if (rendererRef.current && gameState) {
        rendererRef.current.render(gameState, selectedUnitId, Math.min(delta, 0.1));
      }

      frameRef.current = requestAnimationFrame(animate);
    };

    frameRef.current = requestAnimationFrame(animate);

    return () => {
      if (frameRef.current) {
        cancelAnimationFrame(frameRef.current);
      }
    };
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

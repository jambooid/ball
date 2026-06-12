import { useRef, useEffect } from 'react';
import { useGameStore } from '../stores/gameStore';
import { useBoardStore } from '../stores/boardStore';
import { BoardRenderer } from './BoardRenderer';

export default function PixiBoard() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<BoardRenderer | null>(null);
  const gameState = useGameStore((s) => s.gameState);
  const selectedUnitId = useBoardStore((s) => s.selectedUnitId);

  useEffect(() => {
    if (!canvasRef.current) return;
    const renderer = new BoardRenderer(canvasRef.current);
    renderer.init().then(() => {
      rendererRef.current = renderer;
      // Trigger initial render
      if (gameState) renderer.render(gameState, selectedUnitId);
    });
    return () => { renderer.destroy(); };
  }, []);

  useEffect(() => {
    if (!rendererRef.current || !gameState) return;
    rendererRef.current.render(gameState, selectedUnitId);
  }, [gameState, selectedUnitId]);

  return (
    <canvas
      ref={canvasRef}
      width={560}
      height={560}
      style={{ borderRadius: 8, cursor: 'pointer' }}
    />
  );
}

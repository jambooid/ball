import { useRef, useEffect } from 'react';
import { useGameStore } from '../stores/gameStore';
import { useBoardStore } from '../stores/boardStore';
import { BoardRenderer } from './BoardRenderer';

export default function PixiBoard() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<BoardRenderer | null>(null);
  const mountedRef = useRef(true);
  const gameState = useGameStore((s) => s.gameState);
  const selectedUnitId = useBoardStore((s) => s.selectedUnitId);

  useEffect(() => {
    if (!canvasRef.current) return;
    const canvas = canvasRef.current;
    const renderer = new BoardRenderer(canvas);

    renderer.init().then(() => {
      if (!mountedRef.current) {
        renderer.destroy();
        return;
      }
      rendererRef.current = renderer;
      // Read latest state from store at init completion time
      const gs = useGameStore.getState().gameState;
      const sel = useBoardStore.getState().selectedUnitId;
      if (gs) renderer.render(gs, sel);
    }).catch((err) => {
      console.error('PixiJS init failed:', err);
    });

    return () => {
      mountedRef.current = false;
      if (rendererRef.current) {
        rendererRef.current.destroy();
        rendererRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!rendererRef.current || !gameState) return;
    try {
      rendererRef.current.render(gameState, selectedUnitId);
    } catch (err) {
      console.error('Board render failed:', err);
    }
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

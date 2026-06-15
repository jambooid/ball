import { useRef, useEffect, useCallback } from 'react';
import { useGameStore } from '../stores/gameStore';
import { useBoardStore } from '../stores/boardStore';
import { BoardRenderer } from './BoardRenderer';
import { pixelToHex } from './HexUtils';
import type { HexCoord } from '@ball/engine';

interface Props {
  onPlaceUnit: (unitId: string, hex: HexCoord) => void;
}

export default function PixiBoard({ onPlaceUnit }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<BoardRenderer | null>(null);
  const mountedRef = useRef(true);
  const gameState = useGameStore((s) => s.gameState);
  const selectedUnitId = useBoardStore((s) => s.selectedUnitId);
  const selectUnit = useBoardStore((s) => s.selectUnit);

  useEffect(() => {
    if (!canvasRef.current) return;
    const canvas = canvasRef.current;

    // Reset mounted flag for StrictMode double-mount safety
    mountedRef.current = true;

    // Defer PixiJS init to avoid blocking the game loop startup.
    // WebGL context creation can synchronize with the browser compositor,
    // potentially delaying requestAnimationFrame callbacks in some browsers.
    const raf = requestAnimationFrame(() => {
      if (!mountedRef.current) return;
      const renderer = new BoardRenderer(canvas);

      renderer.init().then(() => {
        if (!mountedRef.current) {
          renderer.destroy();
          return;
        }
        rendererRef.current = renderer;
        const gs = useGameStore.getState().gameState;
        const sel = useBoardStore.getState().selectedUnitId;
        if (gs) renderer.render(gs, sel);
      }).catch((err) => {
        console.error('PixiJS init failed:', err);
      });
    });

    return () => {
      mountedRef.current = false;
      cancelAnimationFrame(raf);
      if (rendererRef.current) {
        rendererRef.current.destroy();
        rendererRef.current = null;
      }
    };
  }, []);

  // Track battle event count to detect new events for floating damage numbers
  const lastEventCountRef = useRef(0);

  useEffect(() => {
    if (!rendererRef.current || !gameState) return;
    try {
      // Create floating texts for new battle events
      if (gameState.phase === 'BATTLE' || gameState.phase === 'RESULT') {
        const newEvents = gameState.battleEvents.slice(lastEventCountRef.current);
        for (const ev of newEvents) {
          // Find the target unit to get its position
          const allUnits = gameState.players.flatMap(p => p.board);
          const target = allUnits.find(u => u.id === ev.targetId);
          if (target?.position) {
            if (ev.type === 'damage_dealt') {
              rendererRef.current.addFloatingText(
                target.position.q, target.position.r,
                `-${ev.value}`, '#e74c3c',
              );
            } else if (ev.type === 'crit_damage') {
              rendererRef.current.addFloatingText(
                target.position.q, target.position.r,
                `-${ev.value} CRIT`, '#ffd700',
              );
            } else if (ev.type === 'dodge') {
              rendererRef.current.addFloatingText(
                target.position.q, target.position.r,
                'MISS', '#aaaaaa',
              );
            } else if (ev.type === 'death') {
              rendererRef.current.addFloatingText(
                target.position.q, target.position.r,
                '💀', '#ff4444',
              );
            }
          }
        }
      }
      lastEventCountRef.current = gameState.battleEvents.length;

      rendererRef.current.render(gameState, selectedUnitId);
    } catch (err) {
      console.error('Board render failed:', err);
    }
  }, [gameState, selectedUnitId]);

  const handleClick = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || !gameState || gameState.phase !== 'PREPARATION') return;

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    // Canvas click in canvas pixel space (accounting for CSS scaling)
    const canvasX = (e.clientX - rect.left) * scaleX;
    const canvasY = (e.clientY - rect.top) * scaleY;
    // pixelToHex now handles board offsets internally
    const hex = pixelToHex(canvasX, canvasY);

    if (!gameState) return;
    const human = gameState.players.find(p => p.isHuman);
    if (!human) return;

    const clickedUnit = human.board.find(
      u => u.position && u.position.q === hex.q && u.position.r === hex.r
    );

    if (selectedUnitId) {
      // A unit is selected — try to place it on the clicked hex
      const selectedUnit = [...human.bench, ...human.board].find(u => u.id === selectedUnitId);
      if (selectedUnit) {
        onPlaceUnit(selectedUnitId, hex);
        selectUnit(null);
      }
    } else if (clickedUnit) {
      // Select the unit at the clicked hex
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

import { useGameStore } from '../stores/gameStore';
import { useBoardStore } from '../stores/boardStore';
import { getUnitDefinition } from '@ball/engine';

export default function BenchBar() {
  const gameState = useGameStore((s) => s.gameState);
  const selectedUnitId = useBoardStore((s) => s.selectedUnitId);
  const selectUnit = useBoardStore((s) => s.selectUnit);
  if (!gameState) return null;

  const human = gameState.players.find(p => p.isHuman)!;
  const boardUsed = human.board.length;
  const boardMax = human.level;
  const benchUsed = human.bench.length;
  const benchMax = 8;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'center', gap: 16, padding: '2px 4px', fontSize: 11, color: '#aaa' }}>
        <span>Board: <b style={{ color: boardUsed >= boardMax ? '#e74c3c' : '#ffd700' }}>{boardUsed}/{boardMax}</b></span>
        <span>Bench: <b style={{ color: benchUsed >= benchMax ? '#e74c3c' : '#ffd700' }}>{benchUsed}/{benchMax}</b></span>
        <span>Lv.{human.level}</span>
      </div>
      <div style={{ display: 'flex', gap: 4, padding: 4 }}>
      {Array.from({ length: 8 }).map((_, i) => {
        const unit = human.bench[i];
        if (!unit) return <div key={i} style={{ width: 60, height: 60, background: '#16213e', borderRadius: 4, border: '1px dashed #333' }} />;
        const def = getUnitDefinition(unit.definitionId);
        const isSelected = selectedUnitId === unit.id;
        return (
          <div key={unit.id} onClick={() => selectUnit(isSelected ? null : unit.id)} style={{ width: 60, height: 60, background: isSelected ? '#2c3e6b' : '#16213e', borderRadius: 4, cursor: 'pointer', border: isSelected ? '2px solid #ffd700' : '1px solid #333', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', fontSize: 10 }}>
            <div style={{ fontWeight: 'bold' }}>{def?.name?.slice(0, 6) ?? '?'}</div>
            <div style={{ color: '#ffd700' }}>{'⭐'.repeat(unit.starLevel)}</div>
            <div style={{ color: '#2ecc71', fontSize: 8 }}>{unit.currentHp}/{unit.maxHp}</div>
          </div>
        );
      })}
    </div>
    </div>
  );
}

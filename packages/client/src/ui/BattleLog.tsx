import { useGameStore } from '../stores/gameStore';
import { getUnitDefinition } from '@ball/engine';

export default function BattleLog() {
  const gameState = useGameStore((s) => s.gameState);
  if (!gameState || gameState.battleEvents.length === 0) return null;

  const recent = gameState.battleEvents.slice(-15);

  return (
    <div style={{ padding: 8, background: '#0f3460', borderRadius: 4, maxHeight: 180, overflow: 'auto', fontSize: 11 }}>
      <h4 style={{ color: '#e94560', marginBottom: 4 }}>Battle Log</h4>
      {recent.map((e, i) => {
        if (e.type === 'attack' || e.type === 'damage_dealt') {
          const allUnits = gameState.players.flatMap(p => [...p.board, ...p.bench]);
          const src = allUnits.find(u => u.id === e.sourceId);
          const tgt = allUnits.find(u => u.id === e.targetId);
          const srcName = src ? getUnitDefinition(src.definitionId)?.name : '?';
          const tgtName = tgt ? getUnitDefinition(tgt.definitionId)?.name : '?';
          return <div key={i} style={{ color: '#aaa' }}>{srcName} → {tgtName} (t{e.tick})</div>;
        }
        if (e.type === 'death') {
          const allUnits = gameState.players.flatMap(p => [...p.board, ...p.bench]);
          const u = allUnits.find(x => x.id === e.targetId);
          const name = u ? getUnitDefinition(u.definitionId)?.name : '?';
          return <div key={i} style={{ color: '#e74c3c' }}>💀 {name} died (t{e.tick})</div>;
        }
        return null;
      })}
    </div>
  );
}

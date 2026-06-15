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
          const srcName = getUnitDefinition(e.sourceDefId ?? '')?.name ?? '?';
          const tgtName = getUnitDefinition(e.targetDefId ?? '')?.name ?? '?';
          return <div key={i} style={{ color: '#aaa' }}>{srcName} → {tgtName} -{e.value} (t{e.tick})</div>;
        }
        if (e.type === 'crit_damage') {
          const srcName = getUnitDefinition(e.sourceDefId ?? '')?.name ?? '?';
          const tgtName = getUnitDefinition(e.targetDefId ?? '')?.name ?? '?';
          return <div key={i} style={{ color: '#ffd700' }}>💥 {srcName} → {tgtName} -{e.value} CRIT (t{e.tick})</div>;
        }
        if (e.type === 'dodge') {
          const tgtName = getUnitDefinition(e.targetDefId ?? '')?.name ?? '?';
          return <div key={i} style={{ color: '#aaaaaa' }}>🌀 {tgtName} dodged (t{e.tick})</div>;
        }
        if (e.type === 'death') {
          const name = getUnitDefinition(e.targetDefId ?? '')?.name ?? '?';
          return <div key={i} style={{ color: '#e74c3c' }}>💀 {name} died (t{e.tick})</div>;
        }
        return null;
      })}
    </div>
  );
}

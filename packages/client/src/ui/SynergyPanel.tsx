import { useGameStore } from '../stores/gameStore';

export default function SynergyPanel() {
  const gameState = useGameStore((s) => s.gameState);
  if (!gameState) return null;

  const human = gameState.players.find(p => p.isHuman)!;
  const synergies = human.synergies;

  return (
    <div style={{ padding: 8, background: '#16213e', borderRadius: 8 }}>
      <h3 style={{ fontSize: 14, marginBottom: 8, color: '#e94560' }}>Synergies</h3>
      {synergies.length === 0 && <p style={{ color: '#666', fontSize: 12 }}>No active synergies</p>}
      {synergies.map(s => (
        <div key={s.name} style={{ padding: '5px 8px', marginBottom: 4, borderRadius: 4, background: s.type === 'race' ? '#1a3a5c' : '#3a1a5c', fontSize: 12 }}>
          <strong>{s.name}</strong> ({s.type} {s.activeLevel})
          <div style={{ color: '#aaa' }}>{s.threshold.description}</div>
        </div>
      ))}
    </div>
  );
}

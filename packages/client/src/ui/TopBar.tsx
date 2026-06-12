import { useGameStore } from '../stores/gameStore';

export default function TopBar() {
  const gameState = useGameStore((s) => s.gameState);
  if (!gameState) return null;

  const human = gameState.players.find(p => p.isHuman)!;
  const timerSeconds = Math.ceil(gameState.globalTimer / 1000);
  const alive = gameState.players.filter(p => p.status === 'alive');

  const dbgTick = typeof window !== 'undefined' ? (window as any).__dbgTick ?? 0 : 0;

  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 16px', background: '#0f3460', borderBottom: '2px solid #e94560', flexWrap: 'wrap', gap: 8 }}>
      <div style={{ fontWeight: 'bold', fontSize: 18, minWidth: 180 }}>
        Round {gameState.round} — {gameState.phase}
        {(gameState.phase === 'PREPARATION' || gameState.phase === 'RESULT') && (
          <span style={{ color: timerSeconds <= 5 ? '#e74c3c' : '#eee', marginLeft: 12 }}>{timerSeconds}s</span>
        )}
        {gameState.phase === 'BATTLE' && <span style={{ color: '#e74c3c', marginLeft: 12 }}>Battle!</span>}
        {gameState.phase === 'GAME_OVER' && <span style={{ color: '#ffd700', marginLeft: 12 }}>Game Over!</span>}
        <span style={{ color: '#666', fontSize: 10, marginLeft: 8 }}>tick:{dbgTick} raw:{gameState.globalTimer}</span>
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {alive.map(p => (
          <div key={p.id} style={{ padding: '4px 10px', borderRadius: 4, background: p.isHuman ? '#e94560' : '#16213e', color: '#fff', fontSize: 12 }}>
            <div style={{ fontWeight: 'bold' }}>{p.isHuman ? 'You' : p.persona}</div>
            <div>❤️ {p.hp} 💰 {p.gold} Lv{p.level}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

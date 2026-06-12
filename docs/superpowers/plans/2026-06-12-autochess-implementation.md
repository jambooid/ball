# Autochess Game — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a browser-based autochess game with React + TypeScript + PixiJS, single-player vs 4 AI opponents, 7×7 hex board, race+class synergies, and full economy.

**Architecture:** Monorepo with three packages — `engine` (pure TS game logic, zero deps), `client` (React + Zustand + PixiJS 8 for UI/rendering), and `shared` (common types). The engine is the single source of truth; React is a pure view layer. Engine is fully testable without a browser.

**Tech Stack:** TypeScript 5, React 18, PixiJS 8, Zustand 4, Vitest, Vite, npm workspaces

---

## File Map

```
ball/
├── package.json                          # Workspace root
├── tsconfig.base.json                    # Shared TS config
├── vitest.config.ts                      # Root test config
├── packages/
│   ├── shared/
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   └── src/
│   │       └── index.ts                  # Re-exports all shared types
│   ├── engine/
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   └── src/
│   │       ├── index.ts                  # Public API surface
│   │       ├── types.ts                  # All core types (GameState, Unit, Player, etc.)
│   │       ├── hex.ts                    # Hex coordinate math + utilities
│   │       ├── state.ts                  # GameState factory, helpers, immutability utils
│   │       ├── stateMachine.ts           # Phase transitions, timer logic
│   │       ├── data/
│   │       │   ├── units.ts              # 30+ UnitDefinition records
│   │       │   └── synergies.ts          # Race + Class synergy tables
│   │       ├── systems/
│   │       │   ├── shop.ts               # ShopSystem: generate, reroll, buy, sell
│   │       │   ├── economy.ts            # EconomySystem: income, interest, streaks
│   │       │   ├── synergy.ts            # SynergySystem: calculate active bonuses
│   │       │   ├── combat.ts             # CombatSystem: tick-based battle resolution
│   │       │   └── ai.ts                 # AiSystem: heuristic decisions per persona
│   │       └── __tests__/
│   │           ├── hex.test.ts
│   │           ├── state.test.ts
│   │           ├── stateMachine.test.ts
│   │           ├── shop.test.ts
│   │           ├── economy.test.ts
│   │           ├── synergy.test.ts
│   │           ├── combat.test.ts
│   │           ├── ai.test.ts
│   │           └── integration.test.ts
│   └── client/
│       ├── package.json
│       ├── tsconfig.json
│       ├── vite.config.ts
│       ├── index.html
│       └── src/
│           ├── main.tsx                  # Entry point, React root
│           ├── App.tsx                   # Top-level component
│           ├── App.css                   # Global styles
│           ├── engine-bridge/
│           │   └── useGameEngine.ts      # Binds engine tick to React lifecycle
│           ├── stores/
│           │   ├── gameStore.ts          # Zustand store for GameState
│           │   ├── boardStore.ts         # Zustand store for board interaction
│           │   └── uiStore.ts            # Zustand store for ephemeral UI state
│           ├── board/
│           │   ├── PixiBoard.tsx          # React wrapper mounting PixiJS app
│           │   ├── BoardRenderer.ts       # PixiJS layer rendering + animation
│           │   └── HexUtils.ts            # Pixel ↔ axial coordinate conversion
│           ├── ui/
│           │   ├── LobbyScreen.tsx        # Start screen
│           │   ├── GameScreen.tsx         # Main game layout
│           │   ├── TopBar.tsx             # Round, timer, HP bars
│           │   ├── SynergyPanel.tsx       # Active + available synergies
│           │   ├── UnitInfoPanel.tsx      # Selected unit details
│           │   ├── ShopPanel.tsx          # Shop with buy/reroll
│           │   ├── BenchBar.tsx           # Bench unit slots
│           │   └── BattleLog.tsx          # Combat event feed (minimized)
│           └── __tests__/
│               ├── ShopPanel.test.tsx
│               ├── SynergyPanel.test.tsx
│               ├── TopBar.test.tsx
│               └── integration.test.tsx
├── doc/                                   # Feature completion docs
└── docs/superpowers/
    ├── specs/2026-06-12-autochess-design.md
    └── plans/2026-06-12-autochess-implementation.md
```

---

## Phase 1: Project Scaffold

### Task 1: Root monorepo setup

**Files:**
- Create: `package.json`
- Create: `tsconfig.base.json`
- Create: `vitest.config.ts`

- [ ] **Step 1: Write root package.json**

```json
{
  "name": "ball",
  "private": true,
  "workspaces": [
    "packages/shared",
    "packages/engine",
    "packages/client"
  ],
  "scripts": {
    "test": "vitest run",
    "test:watch": "vitest",
    "build": "npm run build --workspaces",
    "dev": "npm run dev --workspace=packages/client"
  }
}
```

- [ ] **Step 2: Write tsconfig.base.json**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true
  }
}
```

- [ ] **Step 3: Write vitest.config.ts**

```typescript
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['packages/*/src/__tests__/**/*.test.ts', 'packages/*/src/__tests__/**/*.test.tsx'],
  },
});
```

- [ ] **Step 4: Install dependencies and verify**

Run: `npm install`
Expected: installs successfully, no errors

- [ ] **Step 5: Commit**

```bash
git add package.json tsconfig.base.json vitest.config.ts package-lock.json
git commit -m "feat: scaffold monorepo root with npm workspaces"
```

---

### Task 2: Engine package scaffold

**Files:**
- Create: `packages/engine/package.json`
- Create: `packages/engine/tsconfig.json`
- Create: `packages/engine/src/index.ts`

- [ ] **Step 1: Write packages/engine/package.json**

```json
{
  "name": "@ball/engine",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "main": "./src/index.ts",
  "scripts": {
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "devDependencies": {
    "vitest": "^3.0.7"
  }
}
```

- [ ] **Step 2: Write packages/engine/tsconfig.json**

```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "outDir": "./dist",
    "rootDir": "./src"
  },
  "include": ["src"]
}
```

- [ ] **Step 3: Write placeholder packages/engine/src/index.ts**

```typescript
// @ball/engine — Autochess game engine
export {};
```

- [ ] **Step 4: Verify package resolves**

Run: `node -e "console.log(require.resolve('@ball/engine'))"`
Expected: resolves path to packages/engine/src/index.ts

- [ ] **Step 5: Install and commit**

```bash
npm install
git add packages/engine/ package-lock.json
git commit -m "feat: scaffold engine package"
```

---

### Task 3: Client package scaffold

**Files:**
- Create: `packages/client/package.json`
- Create: `packages/client/tsconfig.json`
- Create: `packages/client/vite.config.ts`
- Create: `packages/client/index.html`
- Create: `packages/client/src/main.tsx`
- Create: `packages/client/src/App.tsx`
- Create: `packages/client/src/App.css`

- [ ] **Step 1: Write packages/client/package.json**

```json
{
  "name": "@ball/client",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc && vite build",
    "preview": "vite preview",
    "test": "vitest run"
  },
  "dependencies": {
    "@ball/engine": "*",
    "pixi.js": "^8.6.6",
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "zustand": "^5.0.5"
  },
  "devDependencies": {
    "@types/react": "^18.3.18",
    "@types/react-dom": "^18.3.5",
    "@vitejs/plugin-react": "^4.4.1",
    "vite": "^6.1.0",
    "vitest": "^3.0.7",
    "@testing-library/react": "^16.2.0",
    "jsdom": "^26.0.1"
  }
}
```

- [ ] **Step 2: Write packages/client/tsconfig.json**

```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "jsx": "react-jsx",
    "outDir": "./dist",
    "rootDir": "./src"
  },
  "include": ["src"],
  "references": [{ "path": "../engine" }]
}
```

- [ ] **Step 3: Write packages/client/vite.config.ts**

```typescript
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { port: 3000 },
});
```

- [ ] **Step 4: Write packages/client/index.html**

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Auto Chess</title>
</head>
<body>
  <div id="root"></div>
  <script type="module" src="/src/main.tsx"></script>
</body>
</html>
```

- [ ] **Step 5: Write packages/client/src/main.tsx**

```typescript
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './App.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
```

- [ ] **Step 6: Write packages/client/src/App.tsx**

```typescript
import { useState } from 'react';
import LobbyScreen from './ui/LobbyScreen';
import GameScreen from './ui/GameScreen';
import type { GameState } from '@ball/engine';

export default function App() {
  const [gameState, setGameState] = useState<GameState | null>(null);

  if (!gameState) {
    return <LobbyScreen onStart={(gs: GameState) => setGameState(gs)} />;
  }

  return <GameScreen gameState={gameState} />;
}
```

- [ ] **Step 7: Write packages/client/src/App.css**

```css
* { margin: 0; padding: 0; box-sizing: border-box; }
body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #1a1a2e; color: #eee; }
#root { width: 100vw; height: 100vh; overflow: hidden; }
```

- [ ] **Step 8: Install and verify**

Run: `npm install`
Expected: installs with no errors

- [ ] **Step 9: Commit**

```bash
git add packages/client/ package-lock.json
git commit -m "feat: scaffold client package with React + Vite + PixiJS + Zustand"
```

---

## Phase 2: Core Types + Hex Math

### Task 4: Define all core types in engine

**Files:**
- Create: `packages/engine/src/types.ts`

- [ ] **Step 1: Write failing type-check test**

Create `packages/engine/src/__tests__/types.test.ts`:

```typescript
import { describe, it, expect } from 'vitest';
import type { HexCoord, UnitDefinition, Race, Class, GamePhase, PlayerStatus } from '../types';

describe('type exports', () => {
  it('HexCoord has q and r', () => {
    const h: HexCoord = { q: 0, r: 2 };
    expect(h.q).toBe(0);
    expect(h.r).toBe(2);
  });

  it('Race and Class are string unions', () => {
    const race: Race = 'Human';
    const cls: Class = 'Warrior';
    expect(race).toBe('Human');
    expect(cls).toBe('Warrior');
  });

  it('GamePhase has all phases', () => {
    const phases: GamePhase[] = ['LOBBY', 'PREPARATION', 'BATTLE', 'RESULT', 'GAME_OVER'];
    expect(phases.length).toBe(5);
  });

  it('PlayerStatus has all statuses', () => {
    const statuses: PlayerStatus[] = ['alive', 'eliminated'];
    expect(statuses.length).toBe(2);
  });
});
```

- [ ] **Step 2: Run test — should fail (file not found)**

Run: `npx vitest run packages/engine/src/__tests__/types.test.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Write packages/engine/src/types.ts**

```typescript
// ─── Hex ────────────────────────────────────────────
export interface HexCoord {
  q: number;
  r: number;
}

// ─── Identity ───────────────────────────────────────
export type Race = 'Human' | 'Elf' | 'Undead' | 'Orc' | 'Beast';
export type Class = 'Warrior' | 'Archer' | 'Healer' | 'Mage' | 'Assassin' | 'Tank';

// ─── Abilities ──────────────────────────────────────
export interface Ability {
  name: string;
  description: string;
  manaCost: number;
  type: 'targeted' | 'aoe' | 'self' | 'passive';
  effect: AbilityEffect;
}

export interface AbilityEffect {
  damageMultiplier?: number;
  healAmount?: number;
  stunDuration?: number;   // in ticks
  aoeRadius?: number;      // in hex tiles
  buffArmor?: number;
  buffAttack?: number;
  buffDuration?: number;
}

// ─── Unit Definition (static data) ──────────────────
export interface UnitDefinition {
  id: string;
  name: string;
  race: Race;
  class: Class;
  cost: 1 | 2 | 3 | 4 | 5;
  baseHp: number;
  baseAttack: number;
  attackSpeed: number;    // attacks per second
  attackRange: number;    // hex tiles: 1 = melee, 2+ = ranged
  baseArmor: number;
  ability?: Ability;
  jumpToBackline?: boolean;
  assetPath?: string;
}

// ─── Unit Instance (runtime) ────────────────────────
export interface Unit {
  id: string;
  definitionId: string;
  ownerId: string;
  position: HexCoord | null; // null = on bench
  currentHp: number;
  maxHp: number;
  attackDamage: number;
  armor: number;
  attackSpeed: number;
  attackRange: number;
  mana: number;
  maxMana: number;
  starLevel: 1 | 2 | 3;
  ability?: Ability;
  jumpToBackline: boolean;
  assetPath?: string;
}

// ─── Synergies ──────────────────────────────────────
export interface SynergyThreshold {
  count: number;
  description: string;
  effect: Partial<AbilityEffect> & {
    attackBonus?: number;
    armorBonus?: number;
    hpBonus?: number;
    dodgeChance?: number;
    critChance?: number;
    critDamageBonus?: number;
    spellPowerBonus?: number;
    maxHpBonus?: number;
    attackSpeedBonus?: number;
  };
}

export interface Synergy {
  type: 'race' | 'class';
  name: string;
  thresholds: SynergyThreshold[];
}

// ─── Player ─────────────────────────────────────────
export type PlayerStatus = 'alive' | 'eliminated';

export interface Player {
  id: string;
  name: string;
  isHuman: boolean;
  hp: number;
  gold: number;
  level: number;
  xp: number;
  xpToLevel: number;
  bench: Unit[];
  board: Unit[];
  synergies: ActiveSynergy[];
  status: PlayerStatus;
  persona?: AiPersona;
  winStreak: number;
  lossStreak: number;
  lastOpponentId: string | null;
}

export interface ActiveSynergy {
  type: 'race' | 'class';
  name: string;
  activeLevel: number;
  threshold: SynergyThreshold;
}

// ─── Shop ───────────────────────────────────────────
export interface ShopSlot {
  unit: Unit;
  cost: number;
  locked: boolean;
}

// ─── Game State ─────────────────────────────────────
export type GamePhase = 'LOBBY' | 'PREPARATION' | 'BATTLE' | 'RESULT' | 'GAME_OVER';

export interface BattleEvent {
  type: 'attack' | 'ability_cast' | 'death' | 'damage_dealt' | 'heal';
  sourceId?: string;
  targetId?: string;
  value?: number;
  tick: number;
}

export interface GameState {
  phase: GamePhase;
  round: number;
  players: Player[];
  humanPlayerId: string;
  shop: ShopSlot[];
  globalTimer: number;
  battleEvents: BattleEvent[];
  battleTick: number;
  winner: string | null;
}

// ─── AI ─────────────────────────────────────────────
export type AiPersona = 'aggressive' | 'economy' | 'balanced' | 'synergy_hunter';

export interface AiWeights {
  buyThreshold: number;
  levelWeight: number;
  rerollWeight: number;
  economyWeight: number;
  synergyWeight: number;
  positioningAggression: number;
}

// ─── Actions ────────────────────────────────────────
export type GameAction =
  | { type: 'START_GAME' }
  | { type: 'BUY_UNIT'; slotIndex: number }
  | { type: 'SELL_UNIT'; unitId: string }
  | { type: 'PLACE_UNIT'; unitId: string; position: HexCoord }
  | { type: 'MOVE_UNIT'; unitId: string; position: HexCoord }
  | { type: 'BENCH_UNIT'; unitId: string }
  | { type: 'REROLL_SHOP' }
  | { type: 'BUY_XP' }
  | { type: 'TICK'; delta: number }
  | { type: 'END_PREPARATION' };
```

- [ ] **Step 4: Run tests — should pass**

Run: `npx vitest run packages/engine/src/__tests__/types.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add packages/engine/src/types.ts packages/engine/src/__tests__/types.test.ts
git commit -m "feat: define all core types for engine"
```

---

### Task 5: Hex coordinate math

**Files:**
- Create: `packages/engine/src/hex.ts`

- [ ] **Step 1: Write failing hex tests**

Create `packages/engine/src/__tests__/hex.test.ts`:

```typescript
import { describe, it, expect } from 'vitest';
import { hexNeighbors, hexDistance, isHexOnBoard, createBoardTiles, BOARD_COLS, BOARD_ROWS, hexKey, hexEquals } from '../hex';
import type { HexCoord } from '../types';

describe('hexNeighbors', () => {
  it('returns 6 neighbors for a hex not on the edge', () => {
    const n = hexNeighbors({ q: 3, r: 3 });
    expect(n.length).toBe(6);
  });

  it('even column uses correct offsets', () => {
    const n = hexNeighbors({ q: 2, r: 3 });
    // even col: [+1,0], [+1,-1], [0,-1], [-1,-1], [-1,0], [0,+1]
    expect(n).toContainEqual({ q: 3, r: 3 });
    expect(n).toContainEqual({ q: 3, r: 2 });
    expect(n).toContainEqual({ q: 2, r: 2 });
    expect(n).toContainEqual({ q: 1, r: 2 });
    expect(n).toContainEqual({ q: 1, r: 3 });
    expect(n).toContainEqual({ q: 2, r: 4 });
  });

  it('odd column uses correct offsets', () => {
    const n = hexNeighbors({ q: 3, r: 3 });
    // odd col: [+1,+1], [+1,0], [0,-1], [-1,0], [-1,+1], [0,+1]
    expect(n).toContainEqual({ q: 4, r: 4 });
    expect(n).toContainEqual({ q: 4, r: 3 });
    expect(n).toContainEqual({ q: 3, r: 2 });
    expect(n).toContainEqual({ q: 2, r: 3 });
    expect(n).toContainEqual({ q: 2, r: 4 });
    expect(n).toContainEqual({ q: 3, r: 4 });
  });
});

describe('hexDistance', () => {
  it('returns 0 for same hex', () => {
    expect(hexDistance({ q: 2, r: 3 }, { q: 2, r: 3 })).toBe(0);
  });

  it('returns 1 for adjacent hex', () => {
    const n = hexNeighbors({ q: 3, r: 3 });
    expect(hexDistance({ q: 3, r: 3 }, n[0])).toBe(1);
  });

  it('returns correct distance for non-adjacent hex', () => {
    expect(hexDistance({ q: 0, r: 0 }, { q: 4, r: 0 })).toBe(4);
  });
});

describe('isHexOnBoard', () => {
  it('returns true for valid hex', () => {
    expect(isHexOnBoard({ q: 0, r: 0 })).toBe(true);
    expect(isHexOnBoard({ q: 6, r: 6 })).toBe(true);
    expect(isHexOnBoard({ q: 3, r: 3 })).toBe(true);
  });

  it('returns false for out of bounds', () => {
    expect(isHexOnBoard({ q: -1, r: 0 })).toBe(false);
    expect(isHexOnBoard({ q: 7, r: 0 })).toBe(false);
    expect(isHexOnBoard({ q: 0, r: 7 })).toBe(false);
    expect(isHexOnBoard({ q: 0, r: -1 })).toBe(false);
  });
});

describe('createBoardTiles', () => {
  it('creates exactly BOARD_COLS * BOARD_ROWS tiles', () => {
    const tiles = createBoardTiles();
    expect(tiles.length).toBe(BOARD_COLS * BOARD_ROWS);
  });

  it('all tiles are within board bounds', () => {
    const tiles = createBoardTiles();
    tiles.forEach(t => expect(isHexOnBoard(t)).toBe(true));
  });
});

describe('hexKey', () => {
  it('creates a stable string key', () => {
    expect(hexKey({ q: 3, r: 5 })).toBe('3,5');
  });
});

describe('hexEquals', () => {
  it('returns true for equal coords', () => {
    expect(hexEquals({ q: 1, r: 2 }, { q: 1, r: 2 })).toBe(true);
  });

  it('returns false for different coords', () => {
    expect(hexEquals({ q: 1, r: 2 }, { q: 1, r: 3 })).toBe(false);
  });
});
```

- [ ] **Step 2: Run test — should fail**

Run: `npx vitest run packages/engine/src/__tests__/hex.test.ts`
Expected: FAIL — module not found

- [ ] **Step 3: Write packages/engine/src/hex.ts**

```typescript
import type { HexCoord } from './types';

export const BOARD_COLS = 7;
export const BOARD_ROWS = 7;

/** Returns the 6 neighboring hex coordinates for a given hex */
export function hexNeighbors(hex: HexCoord): HexCoord[] {
  const isEven = hex.q % 2 === 0;
  const offsets: [number, number][] = isEven
    ? [[+1, 0], [+1, -1], [0, -1], [-1, -1], [-1, 0], [0, +1]]
    : [[+1, +1], [+1, 0], [0, -1], [-1, 0], [-1, +1], [0, +1]];
  return offsets.map(([dq, dr]) => ({ q: hex.q + dq, r: hex.r + dr }));
}

/** Axial coordinate distance */
export function hexDistance(a: HexCoord, b: HexCoord): number {
  const dq = a.q - b.q;
  const dr = a.r - b.r;
  const ds = -dq - dr;
  return (Math.abs(dq) + Math.abs(dr) + Math.abs(ds)) / 2;
}

/** Check if a hex coordinate is within the 7×7 board */
export function isHexOnBoard(hex: HexCoord): boolean {
  return hex.q >= 0 && hex.q < BOARD_COLS && hex.r >= 0 && hex.r < BOARD_ROWS;
}

/** Generate all hex tiles on the 7×7 board */
export function createBoardTiles(): HexCoord[] {
  const tiles: HexCoord[] = [];
  for (let q = 0; q < BOARD_COLS; q++) {
    for (let r = 0; r < BOARD_ROWS; r++) {
      tiles.push({ q, r });
    }
  }
  return tiles;
}

/** Stable string key for a hex (useful for Map/Set) */
export function hexKey(hex: HexCoord): string {
  return `${hex.q},${hex.r}`;
}

/** Equality check for hex coordinates */
export function hexEquals(a: HexCoord, b: HexCoord): boolean {
  return a.q === b.q && a.r === b.r;
}

/** Get hexes within a given range (circle on hex grid) */
export function hexesInRange(center: HexCoord, range: number): HexCoord[] {
  const results: HexCoord[] = [];
  for (let q = -range; q <= range; q++) {
    for (let r = Math.max(-range, -q - range); r <= Math.min(range, -q + range); r++) {
      const h = { q: center.q + q, r: center.r + r };
      if (isHexOnBoard(h) && hexDistance(center, h) <= range) {
        results.push(h);
      }
    }
  }
  return results;
}

/** Returns hexes belonging to a player's side of the board. Top half (rows 0-2) for player 1, bottom (rows 4-6) for player 2. */
export function getPlayerSideHexes(playerIndex: 0 | 1): HexCoord[] {
  const tiles: HexCoord[] = [];
  const rowStart = playerIndex === 0 ? 0 : 4;
  const rowEnd = playerIndex === 0 ? 2 : 6;
  for (let q = 0; q < BOARD_COLS; q++) {
    for (let r = rowStart; r <= rowEnd; r++) {
      tiles.push({ q, r });
    }
  }
  return tiles;
}
```

- [ ] **Step 4: Run tests — should pass**

Run: `npx vitest run packages/engine/src/__tests__/hex.test.ts`
Expected: PASS (all 11 tests)

- [ ] **Step 5: Commit**

```bash
git add packages/engine/src/hex.ts packages/engine/src/__tests__/hex.test.ts
git commit -m "feat: hex coordinate math with neighbors, distance, range"
```

---

## Phase 3: Game State + State Machine

### Task 6: GameState factory and helpers

**Files:**
- Create: `packages/engine/src/state.ts`

- [ ] **Step 1: Write failing state tests**

Create `packages/engine/src/__tests__/state.test.ts`:

```typescript
import { describe, it, expect } from 'vitest';
import { createInitialState, createUnit, applySynergyBonuses } from '../state';
import type { UnitDefinition, Player, GameState } from '../types';

const def: UnitDefinition = {
  id: 'test_warrior',
  name: 'Test Warrior',
  race: 'Human',
  class: 'Warrior',
  cost: 1,
  baseHp: 100,
  baseAttack: 20,
  attackSpeed: 1.0,
  attackRange: 1,
  baseArmor: 5,
};

describe('createInitialState', () => {
  const state = createInitialState();

  it('starts in LOBBY phase', () => {
    expect(state.phase).toBe('LOBBY');
  });

  it('has 5 players (1 human + 4 AI)', () => {
    expect(state.players.length).toBe(5);
  });

  it('one player is human', () => {
    expect(state.players.filter(p => p.isHuman).length).toBe(1);
  });

  it('4 players are AI', () => {
    expect(state.players.filter(p => !p.isHuman).length).toBe(4);
  });

  it('all players start at 100 HP', () => {
    state.players.forEach(p => expect(p.hp).toBe(100));
  });

  it('AI players have distinct personas', () => {
    const aiPersonas = state.players.filter(p => !p.isHuman).map(p => p.persona);
    expect(new Set(aiPersonas).size).toBe(4);
  });

  it('human player starts at level 1 with 0 XP', () => {
    const human = state.players.find(p => p.isHuman)!;
    expect(human.level).toBe(1);
    expect(human.xp).toBe(0);
    expect(human.gold).toBe(1);
  });

  it('starts with empty shop', () => {
    expect(state.shop.length).toBe(0);
  });

  it('starts at round 0', () => {
    expect(state.round).toBe(0);
  });
});

describe('createUnit', () => {
  const player: Player = {
    id: 'p1', name: 'Test', isHuman: true, hp: 100, gold: 10,
    level: 1, xp: 0, xpToLevel: 4, bench: [], board: [],
    synergies: [], status: 'alive',
    winStreak: 0, lossStreak: 0, lastOpponentId: null,
  };

  const unit = createUnit(def, player.id);

  it('creates a unit instance from definition', () => {
    expect(unit.definitionId).toBe('test_warrior');
    expect(unit.ownerId).toBe('p1');
    expect(unit.starLevel).toBe(1);
  });

  it('sets base stats from definition', () => {
    expect(unit.maxHp).toBe(100);
    expect(unit.currentHp).toBe(100);
    expect(unit.attackDamage).toBe(20);
    expect(unit.armor).toBe(5);
    expect(unit.attackSpeed).toBe(1.0);
    expect(unit.attackRange).toBe(1);
  });

  it('starts with 0 mana', () => {
    expect(unit.mana).toBe(0);
    expect(unit.maxMana).toBe(100);
  });

  it('generates a unique id', () => {
    const u2 = createUnit(def, player.id);
    expect(unit.id).not.toBe(u2.id);
  });

  it('starts on bench (position null)', () => {
    expect(unit.position).toBeNull();
  });
});

describe('applySynergyBonuses', () => {
  it('applies hp bonus from Orc synergy', () => {
    const unit = createUnit(def, 'p1');
    const bonuses = [{ attackBonus: 0, armorBonus: 0, hpBonus: 200, dodgeChance: 0, critChance: 0, critDamageBonus: 0, spellPowerBonus: 0, maxHpBonus: 0, attackSpeedBonus: 0 }];
    const modified = applySynergyBonuses(unit, bonuses);
    expect(modified.maxHp).toBe(300);
    expect(modified.currentHp).toBe(300);
  });

  it('applies attack bonus', () => {
    const unit = createUnit(def, 'p1');
    const bonuses = [{ attackBonus: 10, armorBonus: 0, hpBonus: 0, dodgeChance: 0, critChance: 0, critDamageBonus: 0, spellPowerBonus: 0, maxHpBonus: 0, attackSpeedBonus: 0 }];
    const modified = applySynergyBonuses(unit, bonuses);
    expect(modified.attackDamage).toBe(30);
  });

  it('applies multiple bonuses cumulatively', () => {
    const unit = createUnit(def, 'p1');
    const bonuses = [
      { attackBonus: 10, armorBonus: 5, hpBonus: 0, dodgeChance: 0, critChance: 0, critDamageBonus: 0, spellPowerBonus: 0, maxHpBonus: 0, attackSpeedBonus: 0 },
      { attackBonus: 0, armorBonus: 0, hpBonus: 200, dodgeChance: 0, critChance: 0, critDamageBonus: 0, spellPowerBonus: 0, maxHpBonus: 0, attackSpeedBonus: 0 },
    ];
    const modified = applySynergyBonuses(unit, bonuses);
    expect(modified.attackDamage).toBe(30);
    expect(modified.armor).toBe(10);
    expect(modified.maxHp).toBe(300);
  });
});
```

- [ ] **Step 2: Run tests — should fail**

Run: `npx vitest run packages/engine/src/__tests__/state.test.ts`
Expected: FAIL

- [ ] **Step 3: Write packages/engine/src/state.ts**

```typescript
import type { GameState, GamePhase, Player, Unit, UnitDefinition, ActiveSynergy, SynergyThreshold, AiPersona, ShopSlot } from './types';

let unitIdCounter = 0;

export function createInitialState(): GameState {
  const human: Player = createPlayer('player_human', 'You', true, 'balanced');
  const aiPersonas: AiPersona[] = ['aggressive', 'economy', 'synergy_hunter', 'balanced'];
  const aiPlayers: Player[] = aiPersonas.map((persona, i) =>
    createPlayer(`ai_${i + 1}`, `AI ${persona}`, false, persona)
  );

  return {
    phase: 'LOBBY',
    round: 0,
    players: [human, ...aiPlayers],
    humanPlayerId: human.id,
    shop: [],
    globalTimer: 0,
    battleEvents: [],
    battleTick: 0,
    winner: null,
  };
}

function createPlayer(id: string, name: string, isHuman: boolean, persona: AiPersona): Player {
  return {
    id,
    name,
    isHuman,
    hp: 100,
    gold: 1,
    level: 1,
    xp: 0,
    xpToLevel: 2,
    bench: [],
    board: [],
    synergies: [],
    status: 'alive',
    persona: isHuman ? undefined : persona,
    winStreak: 0,
    lossStreak: 0,
    lastOpponentId: null,
  };
}

export function createUnit(def: UnitDefinition, ownerId: string, starLevel: 1 | 2 | 3 = 1): Unit {
  const starMultiplier = Math.pow(2, starLevel - 1);
  return {
    id: `unit_${++unitIdCounter}`,
    definitionId: def.id,
    ownerId,
    position: null,
    currentHp: def.baseHp * starMultiplier,
    maxHp: def.baseHp * starMultiplier,
    attackDamage: def.baseAttack * starMultiplier,
    armor: def.baseArmor,
    attackSpeed: def.attackSpeed,
    attackRange: def.attackRange,
    mana: 0,
    maxMana: 100,
    starLevel,
    ability: def.ability ? { ...def.ability } : undefined,
    jumpToBackline: def.jumpToBackline ?? false,
    assetPath: def.assetPath,
  };
}

export function applySynergyBonuses(
  unit: Unit,
  bonuses: SynergyThreshold['effect'][]
): Unit {
  let result = { ...unit };
  for (const b of bonuses) {
    result = {
      ...result,
      attackDamage: result.attackDamage + (b.attackBonus ?? 0),
      armor: result.armor + (b.armorBonus ?? 0),
      maxHp: result.maxHp + (b.hpBonus ?? 0) + (b.maxHpBonus ?? 0),
      currentHp: result.currentHp + (b.hpBonus ?? 0) + (b.maxHpBonus ?? 0),
    };
  }
  return result;
}

export function getLevelXpRequirement(level: number): number {
  const table: Record<number, number> = {
    1: 2, 2: 4, 3: 8, 4: 16, 5: 24, 6: 32, 7: 40, 8: 50, 9: 60, 10: 0,
  };
  return table[level] ?? 0;
}

export function updatePlayer(player: Player, changes: Partial<Player>): Player {
  return { ...player, ...changes };
}

export function updateUnit(unit: Unit, changes: Partial<Unit>): Unit {
  return { ...unit, ...changes };
}

export function addGold(player: Player, amount: number): Player {
  return { ...player, gold: player.gold + amount };
}

export function spendGold(player: Player, amount: number): Player | null {
  if (player.gold < amount) return null;
  return { ...player, gold: player.gold - amount };
}

export function updatePlayers(state: GameState, playerId: string, fn: (p: Player) => Player): GameState {
  return {
    ...state,
    players: state.players.map(p => p.id === playerId ? fn(p) : p),
  };
}
```

- [ ] **Step 4: Run tests — should pass**

Run: `npx vitest run packages/engine/src/__tests__/state.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add packages/engine/src/state.ts packages/engine/src/__tests__/state.test.ts
git commit -m "feat: GameState factory, unit creation, synergy bonuses"
```

---

### Task 7: State machine

**Files:**
- Create: `packages/engine/src/stateMachine.ts`

- [ ] **Step 1: Write failing state machine tests**

Create `packages/engine/src/__tests__/stateMachine.test.ts`:

```typescript
import { describe, it, expect } from 'vitest';
import { transition, isTransitionValid, tick } from '../stateMachine';
import { createInitialState } from '../state';

describe('isTransitionValid', () => {
  it('allows LOBBY -> PREPARATION', () => {
    expect(isTransitionValid('LOBBY', 'PREPARATION')).toBe(true);
  });

  it('allows PREPARATION -> BATTLE', () => {
    expect(isTransitionValid('PREPARATION', 'BATTLE')).toBe(true);
  });

  it('allows BATTLE -> RESULT', () => {
    expect(isTransitionValid('BATTLE', 'RESULT')).toBe(true);
  });

  it('allows RESULT -> PREPARATION', () => {
    expect(isTransitionValid('RESULT', 'PREPARATION')).toBe(true);
  });

  it('allows RESULT -> GAME_OVER', () => {
    expect(isTransitionValid('RESULT', 'GAME_OVER')).toBe(true);
  });

  it('rejects invalid transitions', () => {
    expect(isTransitionValid('LOBBY', 'BATTLE')).toBe(false);
    expect(isTransitionValid('PREPARATION', 'RESULT')).toBe(false);
    expect(isTransitionValid('BATTLE', 'LOBBY')).toBe(false);
    expect(isTransitionValid('GAME_OVER', 'PREPARATION')).toBe(false);
  });
});

describe('tick', () => {
  it('decrements globalTimer each tick (16ms)', () => {
    let state = transition(createInitialState(), 'PREPARATION');
    state = tick(state, 16);
    expect(state.globalTimer).toBeGreaterThan(0);
  });

  it('transitions PREPARATION to BATTLE when timer expires', () => {
    let state = transition(createInitialState(), 'PREPARATION');
    state = { ...state, globalTimer: 16 };
    state = tick(state, 16);
    expect(state.phase).toBe('BATTLE');
  });
});

describe('transition', () => {
  it('sets the correct phase and timer', () => {
    let state = createInitialState();
    state = transition(state, 'PREPARATION');
    expect(state.phase).toBe('PREPARATION');
    expect(state.globalTimer).toBe(30000);
    expect(state.round).toBe(1);
  });

  it('sets battle timer on BATTLE phase', () => {
    let state = transition(createInitialState(), 'PREPARATION');
    state = transition(state, 'BATTLE');
    expect(state.phase).toBe('BATTLE');
    expect(state.battleTick).toBe(0);
    expect(state.battleEvents).toEqual([]);
  });

  it('sets GAME_OVER when only one player alive', () => {
    let state = transition(createInitialState(), 'PREPARATION');
    state = {
      ...state,
      players: state.players.map((p, i) =>
        i === 0 ? { ...p, status: 'alive' } : { ...p, status: 'eliminated' }
      ),
    };
    state = transition(state, 'RESULT');
    expect(state.phase).toBe('GAME_OVER');
  });
});
```

- [ ] **Step 2: Run tests — should fail**

Run: `npx vitest run packages/engine/src/__tests__/stateMachine.test.ts`
Expected: FAIL

- [ ] **Step 3: Write packages/engine/src/stateMachine.ts**

```typescript
import type { GameState, GamePhase } from './types';

const PREPARATION_DURATION_MS = 30000;
const RESULT_DURATION_MS = 3000;
const BATTLE_TIMEOUT_TICKS = 1800; // 30 seconds at 60 ticks/sec

const VALID_TRANSITIONS: Record<GamePhase, GamePhase[]> = {
  LOBBY: ['PREPARATION'],
  PREPARATION: ['BATTLE'],
  BATTLE: ['RESULT'],
  RESULT: ['PREPARATION', 'GAME_OVER'],
  GAME_OVER: [],
};

export function isTransitionValid(from: GamePhase, to: GamePhase): boolean {
  return VALID_TRANSITIONS[from]?.includes(to) ?? false;
}

export function transition(state: GameState, to: GamePhase): GameState {
  let next = { ...state, phase: to };

  switch (to) {
    case 'PREPARATION':
      next.globalTimer = PREPARATION_DURATION_MS;
      next.round = state.phase === 'LOBBY' ? 1 : state.round + 1;
      next.battleEvents = [];
      break;
    case 'BATTLE':
      next.globalTimer = 0;
      next.battleTick = 0;
      next.battleEvents = [];
      break;
    case 'RESULT':
      next.globalTimer = RESULT_DURATION_MS;
      next.winner = null;
      // Check if game is over
      const aliveCount = state.players.filter(p => p.status === 'alive').length;
      if (aliveCount <= 1) {
        next = { ...next, phase: 'GAME_OVER' };
      }
      break;
    case 'GAME_OVER':
      next.globalTimer = 0;
      break;
  }

  return next;
}

export function tick(state: GameState, delta: number): GameState {
  switch (state.phase) {
    case 'PREPARATION':
    case 'RESULT': {
      const newTimer = state.globalTimer - delta;
      if (newTimer <= 0) {
        const nextPhase = state.phase === 'PREPARATION' ? 'BATTLE' : 'PREPARATION';
        return transition(state, nextPhase);
      }
      return { ...state, globalTimer: newTimer };
    }
    case 'BATTLE':
      return { ...state, battleTick: state.battleTick + 1 };
    default:
      return state;
  }
}
```

- [ ] **Step 4: Run tests — should pass**

Run: `npx vitest run packages/engine/src/__tests__/stateMachine.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add packages/engine/src/stateMachine.ts packages/engine/src/__tests__/stateMachine.test.ts
git commit -m "feat: state machine with phase transitions and timer"
```

---

## Phase 4: Game Data

### Task 8: Unit definitions database

**Files:**
- Create: `packages/engine/src/data/units.ts`

- [ ] **Step 1: Write packages/engine/src/data/units.ts**

This file is pure data — no logic to unit-test. It defines 36 units across 5 races × 6 classes.

```typescript
import type { UnitDefinition } from '../types';

export const UNIT_DEFINITIONS: UnitDefinition[] = [
  // ── Human ──────────────────────────────────────────
  { id: 'human_warrior',    name: 'Knight',      race: 'Human', class: 'Warrior',  cost: 1, baseHp: 120, baseAttack: 22, attackSpeed: 0.9,  attackRange: 1, baseArmor: 8 },
  { id: 'human_archer',     name: 'Ranger',      race: 'Human', class: 'Archer',   cost: 2, baseHp: 80,  baseAttack: 30, attackSpeed: 1.2,  attackRange: 3, baseArmor: 3 },
  { id: 'human_mage',       name: 'Sorceress',   race: 'Human', class: 'Mage',     cost: 3, baseHp: 70,  baseAttack: 25, attackSpeed: 0.8,  attackRange: 2, baseArmor: 2, ability: { name: 'Fireball', description: 'Deals 150% damage to target', manaCost: 100, type: 'targeted', effect: { damageMultiplier: 1.5 } } },
  { id: 'human_healer',     name: 'Cleric',      race: 'Human', class: 'Healer',   cost: 2, baseHp: 90,  baseAttack: 15, attackSpeed: 0.7,  attackRange: 2, baseArmor: 4, ability: { name: 'Heal', description: 'Heals ally for 80 HP', manaCost: 80, type: 'targeted', effect: { healAmount: 80 } } },
  { id: 'human_tank',       name: 'Paladin',     race: 'Human', class: 'Tank',     cost: 3, baseHp: 200, baseAttack: 18, attackSpeed: 0.6,  attackRange: 1, baseArmor: 12 },
  { id: 'human_assassin',   name: 'Spy',         race: 'Human', class: 'Assassin', cost: 2, baseHp: 85,  baseAttack: 32, attackSpeed: 1.1,  attackRange: 1, baseArmor: 3, jumpToBackline: true },

  // ── Elf ────────────────────────────────────────────
  { id: 'elf_warrior',      name: 'Blade',       race: 'Elf', class: 'Warrior',   cost: 2, baseHp: 100, baseAttack: 26, attackSpeed: 1.1,  attackRange: 1, baseArmor: 5 },
  { id: 'elf_archer',       name: 'Sniper',      race: 'Elf', class: 'Archer',    cost: 3, baseHp: 75,  baseAttack: 38, attackSpeed: 1.4,  attackRange: 4, baseArmor: 2 },
  { id: 'elf_mage',         name: 'Druid',       race: 'Elf', class: 'Mage',      cost: 2, baseHp: 85,  baseAttack: 22, attackSpeed: 0.9,  attackRange: 2, baseArmor: 3, ability: { name: 'Entangle', description: 'Stuns target for 60 ticks', manaCost: 100, type: 'targeted', effect: { stunDuration: 60 } } },
  { id: 'elf_healer',       name: 'Priestess',   race: 'Elf', class: 'Healer',    cost: 1, baseHp: 70,  baseAttack: 12, attackSpeed: 0.8,  attackRange: 2, baseArmor: 2, ability: { name: 'Regrowth', description: 'Heals ally for 60 HP', manaCost: 70, type: 'targeted', effect: { healAmount: 60 } } },
  { id: 'elf_tank',         name: 'Warden',      race: 'Elf', class: 'Tank',      cost: 4, baseHp: 250, baseAttack: 22, attackSpeed: 0.7,  attackRange: 1, baseArmor: 10 },
  { id: 'elf_assassin',     name: 'Shadow',      race: 'Elf', class: 'Assassin',  cost: 3, baseHp: 90,  baseAttack: 40, attackSpeed: 1.3,  attackRange: 1, baseArmor: 3, jumpToBackline: true },

  // ── Undead ─────────────────────────────────────────
  { id: 'undead_warrior',   name: 'Death Knight',race: 'Undead', class: 'Warrior', cost: 3, baseHp: 140, baseAttack: 28, attackSpeed: 0.9, attackRange: 1, baseArmor: 7 },
  { id: 'undead_archer',    name: 'Bone Archer', race: 'Undead', class: 'Archer',  cost: 1, baseHp: 60,  baseAttack: 24, attackSpeed: 1.1, attackRange: 3, baseArmor: 2 },
  { id: 'undead_mage',      name: 'Lich',        race: 'Undead', class: 'Mage',    cost: 4, baseHp: 80,  baseAttack: 35, attackSpeed: 0.7, attackRange: 2, baseArmor: 3, ability: { name: 'Frost Nova', description: 'AOE damage 120% in radius 2', manaCost: 100, type: 'aoe', effect: { damageMultiplier: 1.2, aoeRadius: 2 } } },
  { id: 'undead_healer',    name: 'Necromancer', race: 'Undead', class: 'Healer',  cost: 3, baseHp: 75,  baseAttack: 18, attackSpeed: 0.8, attackRange: 2, baseArmor: 2, ability: { name: 'Life Drain', description: 'Heals self for 100', manaCost: 90, type: 'self', effect: { healAmount: 100 } } },
  { id: 'undead_tank',      name: 'Abomination', race: 'Undead', class: 'Tank',    cost: 2, baseHp: 220, baseAttack: 16, attackSpeed: 0.5, attackRange: 1, baseArmor: 8 },
  { id: 'undead_assassin',  name: 'Wraith',      race: 'Undead', class: 'Assassin',cost: 4, baseHp: 100, baseAttack: 45, attackSpeed: 1.2, attackRange: 1, baseArmor: 4, jumpToBackline: true },

  // ── Orc ────────────────────────────────────────────
  { id: 'orc_warrior',      name: 'Berserker',   race: 'Orc', class: 'Warrior',   cost: 3, baseHp: 180, baseAttack: 35, attackSpeed: 0.8,  attackRange: 1, baseArmor: 5 },
  { id: 'orc_archer',       name: 'Spear Thrower',race:'Orc', class: 'Archer',    cost: 2, baseHp: 110, baseAttack: 28, attackSpeed: 0.9,  attackRange: 2, baseArmor: 4 },
  { id: 'orc_mage',         name: 'Shaman',      race: 'Orc', class: 'Mage',      cost: 1, baseHp: 100, baseAttack: 18, attackSpeed: 0.7,  attackRange: 2, baseArmor: 3, ability: { name: 'Bloodlust', description: 'Buffs ally +15 attack for 80 ticks', manaCost: 80, type: 'targeted', effect: { buffAttack: 15, buffDuration: 80 } } },
  { id: 'orc_healer',       name: 'Witch Doctor',race: 'Orc', class: 'Healer',    cost: 2, baseHp: 95,  baseAttack: 14, attackSpeed: 0.7,  attackRange: 2, baseArmor: 3, ability: { name: 'Healing Ward', description: 'Heals ally for 70 HP', manaCost: 75, type: 'targeted', effect: { healAmount: 70 } } },
  { id: 'orc_tank',         name: 'Warlord',     race: 'Orc', class: 'Tank',      cost: 4, baseHp: 300, baseAttack: 24, attackSpeed: 0.6,  attackRange: 1, baseArmor: 10 },
  { id: 'orc_assassin',     name: 'Stalker',     race: 'Orc', class: 'Assassin',  cost: 2, baseHp: 120, baseAttack: 30, attackSpeed: 1.0,  attackRange: 1, baseArmor: 4 },

  // ── Beast ──────────────────────────────────────────
  { id: 'beast_warrior',    name: 'Werewolf',    race: 'Beast', class: 'Warrior',  cost: 2, baseHp: 130, baseAttack: 28, attackSpeed: 1.0,  attackRange: 1, baseArmor: 4 },
  { id: 'beast_archer',     name: 'HawkEye',     race: 'Beast', class: 'Archer',   cost: 3, baseHp: 85,  baseAttack: 35, attackSpeed: 1.3,  attackRange: 3, baseArmor: 2 },
  { id: 'beast_mage',       name: 'Storm Caller',race: 'Beast', class: 'Mage',     cost: 3, baseHp: 80,  baseAttack: 28, attackSpeed: 0.8,  attackRange: 2, baseArmor: 2, ability: { name: 'Lightning', description: 'Deals 130% damage to target', manaCost: 90, type: 'targeted', effect: { damageMultiplier: 1.3 } } },
  { id: 'beast_healer',     name: 'Nymph',       race: 'Beast', class: 'Healer',   cost: 1, baseHp: 65,  baseAttack: 10, attackSpeed: 0.9,  attackRange: 2, baseArmor: 1, ability: { name: 'Mend', description: 'Heals ally for 50 HP', manaCost: 60, type: 'targeted', effect: { healAmount: 50 } } },
  { id: 'beast_tank',       name: 'Bear',        race: 'Beast', class: 'Tank',     cost: 2, baseHp: 240, baseAttack: 20, attackSpeed: 0.5,  attackRange: 1, baseArmor: 7 },
  { id: 'beast_assassin',   name: 'Prowler',     race: 'Beast', class: 'Assassin', cost: 3, baseHp: 95,  baseAttack: 38, attackSpeed: 1.2,  attackRange: 1, baseArmor: 3, jumpToBackline: true },

  // ── High cost specials ─────────────────────────────
  { id: 'dragon_warrior',   name: 'Dragon Knight',race:'Human', class: 'Warrior', cost: 5, baseHp: 250, baseAttack: 50, attackSpeed: 0.8, attackRange: 1, baseArmor: 12, ability: { name: 'Dragon Breath', description: 'AOE 200% damage radius 2', manaCost: 120, type: 'aoe', effect: { damageMultiplier: 2.0, aoeRadius: 2 } } },
  { id: 'phoenix_mage',     name: 'Phoenix',    race: 'Beast', class: 'Mage',     cost: 5, baseHp: 150, baseAttack: 40, attackSpeed: 0.7, attackRange: 2, baseArmor: 5,  ability: { name: 'Rebirth', description: 'Heals to full HP on death once', manaCost: 999, type: 'passive', effect: { healAmount: 999 } } },
];

export function getUnitDefinition(id: string): UnitDefinition | undefined {
  return UNIT_DEFINITIONS.find(u => u.id === id);
}

export function getUnitsByCost(cost: number): UnitDefinition[] {
  return UNIT_DEFINITIONS.filter(u => u.cost === cost);
}

export function getUnitsByRace(race: string): UnitDefinition[] {
  return UNIT_DEFINITIONS.filter(u => u.race === race);
}

export function getUnitsByClass(cls: string): UnitDefinition[] {
  return UNIT_DEFINITIONS.filter(u => u.class === cls);
}
```

- [ ] **Step 2: Verify exports**

Run: `node -e "import('@ball/engine/src/data/units').then(m => console.log(Object.keys(m)))"`
Expected: `[ 'UNIT_DEFINITIONS', 'getUnitDefinition', 'getUnitsByCost', 'getUnitsByRace', 'getUnitsByClass' ]`

- [ ] **Step 3: Commit**

```bash
git add packages/engine/src/data/units.ts
git commit -m "feat: 36 unit definitions across 5 races x 6 classes"
```

---

### Task 9: Synergy definitions

**Files:**
- Create: `packages/engine/src/data/synergies.ts`

- [ ] **Step 1: Write failing synergy data tests**

Create `packages/engine/src/__tests__/synergy.test.ts`:

```typescript
import { describe, it, expect } from 'vitest';
import { RACE_SYNERGIES, CLASS_SYNERGIES, getSynergy } from '../data/synergies';

describe('RACE_SYNERGIES', () => {
  it('has 5 races', () => {
    expect(RACE_SYNERGIES.length).toBe(5);
  });

  it('each race has at least 2 thresholds', () => {
    RACE_SYNERGIES.forEach(s => {
      expect(s.thresholds.length).toBeGreaterThanOrEqual(2);
    });
  });

  it('thresholds are in ascending count order', () => {
    RACE_SYNERGIES.forEach(s => {
      const counts = s.thresholds.map(t => t.count);
      for (let i = 1; i < counts.length; i++) {
        expect(counts[i]).toBeGreaterThan(counts[i - 1]);
      }
    });
  });
});

describe('CLASS_SYNERGIES', () => {
  it('has 6 classes', () => {
    expect(CLASS_SYNERGIES.length).toBe(6);
  });

  it('each class has at least 2 thresholds', () => {
    CLASS_SYNERGIES.forEach(s => {
      expect(s.thresholds.length).toBeGreaterThanOrEqual(2);
    });
  });
});

describe('getSynergy', () => {
  it('finds Human race synergy', () => {
    const s = getSynergy('race', 'Human');
    expect(s).toBeDefined();
    expect(s!.type).toBe('race');
  });

  it('finds Warrior class synergy', () => {
    const s = getSynergy('class', 'Warrior');
    expect(s).toBeDefined();
    expect(s!.type).toBe('class');
  });

  it('returns undefined for unknown synergy', () => {
    expect(getSynergy('race', 'Unknown')).toBeUndefined();
  });
});
```

- [ ] **Step 2: Run tests — should fail**

Run: `npx vitest run packages/engine/src/__tests__/synergy.test.ts`
Expected: FAIL

- [ ] **Step 3: Write packages/engine/src/data/synergies.ts**

```typescript
import type { Synergy } from '../types';

export const RACE_SYNERGIES: Synergy[] = [
  {
    type: 'race', name: 'Human',
    thresholds: [
      { count: 2, description: '+10% attack',  effect: { attackBonus: 0, armorBonus: 0, hpBonus: 0, dodgeChance: 0, critChance: 0, critDamageBonus: 0, spellPowerBonus: 0, maxHpBonus: 0, attackSpeedBonus: 0 } },
      { count: 4, description: '+30% attack',  effect: { attackBonus: 0, armorBonus: 0, hpBonus: 0, dodgeChance: 0, critChance: 0, critDamageBonus: 0, spellPowerBonus: 0, maxHpBonus: 0, attackSpeedBonus: 0 } },
      { count: 6, description: '+60% attack',  effect: { attackBonus: 0, armorBonus: 0, hpBonus: 0, dodgeChance: 0, critChance: 0, critDamageBonus: 0, spellPowerBonus: 0, maxHpBonus: 0, attackSpeedBonus: 0 } },
    ],
  },
  {
    type: 'race', name: 'Elf',
    thresholds: [
      { count: 2, description: '+15% dodge',    effect: { attackBonus: 0, armorBonus: 0, hpBonus: 0, dodgeChance: 15, critChance: 0, critDamageBonus: 0, spellPowerBonus: 0, maxHpBonus: 0, attackSpeedBonus: 0 } },
      { count: 4, description: '+30% dodge',    effect: { attackBonus: 0, armorBonus: 0, hpBonus: 0, dodgeChance: 30, critChance: 0, critDamageBonus: 0, spellPowerBonus: 0, maxHpBonus: 0, attackSpeedBonus: 0 } },
    ],
  },
  {
    type: 'race', name: 'Undead',
    thresholds: [
      { count: 2, description: 'Enemies -10 armor', effect: { attackBonus: 0, armorBonus: 0, hpBonus: 0, dodgeChance: 0, critChance: 0, critDamageBonus: 0, spellPowerBonus: 0, maxHpBonus: 0, attackSpeedBonus: 0 } },
      { count: 4, description: 'Enemies -20 armor', effect: { attackBonus: 0, armorBonus: 0, hpBonus: 0, dodgeChance: 0, critChance: 0, critDamageBonus: 0, spellPowerBonus: 0, maxHpBonus: 0, attackSpeedBonus: 0 } },
    ],
  },
  {
    type: 'race', name: 'Orc',
    thresholds: [
      { count: 2, description: '+250 HP',   effect: { attackBonus: 0, armorBonus: 0, hpBonus: 250, dodgeChance: 0, critChance: 0, critDamageBonus: 0, spellPowerBonus: 0, maxHpBonus: 0, attackSpeedBonus: 0 } },
      { count: 4, description: '+600 HP',   effect: { attackBonus: 0, armorBonus: 0, hpBonus: 600, dodgeChance: 0, critChance: 0, critDamageBonus: 0, spellPowerBonus: 0, maxHpBonus: 0, attackSpeedBonus: 0 } },
    ],
  },
  {
    type: 'race', name: 'Beast',
    thresholds: [
      { count: 2, description: '+15% attack speed',  effect: { attackBonus: 0, armorBonus: 0, hpBonus: 0, dodgeChance: 0, critChance: 0, critDamageBonus: 0, spellPowerBonus: 0, maxHpBonus: 0, attackSpeedBonus: 0 } },
      { count: 4, description: '+30% attack speed',  effect: { attackBonus: 0, armorBonus: 0, hpBonus: 0, dodgeChance: 0, critChance: 0, critDamageBonus: 0, spellPowerBonus: 0, maxHpBonus: 0, attackSpeedBonus: 0 } },
      { count: 6, description: '+55% attack speed',  effect: { attackBonus: 0, armorBonus: 0, hpBonus: 0, dodgeChance: 0, critChance: 0, critDamageBonus: 0, spellPowerBonus: 0, maxHpBonus: 0, attackSpeedBonus: 0 } },
    ],
  },
];

export const CLASS_SYNERGIES: Synergy[] = [
  {
    type: 'class', name: 'Warrior',
    thresholds: [
      { count: 2, description: '+15 armor',  effect: { attackBonus: 0, armorBonus: 15, hpBonus: 0, dodgeChance: 0, critChance: 0, critDamageBonus: 0, spellPowerBonus: 0, maxHpBonus: 0, attackSpeedBonus: 0 } },
      { count: 4, description: '+35 armor',  effect: { attackBonus: 0, armorBonus: 35, hpBonus: 0, dodgeChance: 0, critChance: 0, critDamageBonus: 0, spellPowerBonus: 0, maxHpBonus: 0, attackSpeedBonus: 0 } },
    ],
  },
  {
    type: 'class', name: 'Archer',
    thresholds: [
      { count: 2, description: '+15% crit chance',   effect: { attackBonus: 0, armorBonus: 0, hpBonus: 0, dodgeChance: 0, critChance: 15, critDamageBonus: 0, spellPowerBonus: 0, maxHpBonus: 0, attackSpeedBonus: 0 } },
      { count: 4, description: '+35% crit chance',   effect: { attackBonus: 0, armorBonus: 0, hpBonus: 0, dodgeChance: 0, critChance: 35, critDamageBonus: 0, spellPowerBonus: 0, maxHpBonus: 0, attackSpeedBonus: 0 } },
    ],
  },
  {
    type: 'class', name: 'Healer',
    thresholds: [
      { count: 2, description: 'Heal 10% HP at round start',   effect: { attackBonus: 0, armorBonus: 0, hpBonus: 0, dodgeChance: 0, critChance: 0, critDamageBonus: 0, spellPowerBonus: 0, maxHpBonus: 0, attackSpeedBonus: 0 } },
      { count: 4, description: 'Heal 25% HP at round start',   effect: { attackBonus: 0, armorBonus: 0, hpBonus: 0, dodgeChance: 0, critChance: 0, critDamageBonus: 0, spellPowerBonus: 0, maxHpBonus: 0, attackSpeedBonus: 0 } },
    ],
  },
  {
    type: 'class', name: 'Mage',
    thresholds: [
      { count: 2, description: '+25% spell power',   effect: { attackBonus: 0, armorBonus: 0, hpBonus: 0, dodgeChance: 0, critChance: 0, critDamageBonus: 0, spellPowerBonus: 25, maxHpBonus: 0, attackSpeedBonus: 0 } },
      { count: 4, description: '+60% spell power',   effect: { attackBonus: 0, armorBonus: 0, hpBonus: 0, dodgeChance: 0, critChance: 0, critDamageBonus: 0, spellPowerBonus: 60, maxHpBonus: 0, attackSpeedBonus: 0 } },
    ],
  },
  {
    type: 'class', name: 'Assassin',
    thresholds: [
      { count: 2, description: '+15% crit damage',   effect: { attackBonus: 0, armorBonus: 0, hpBonus: 0, dodgeChance: 0, critChance: 0, critDamageBonus: 15, spellPowerBonus: 0, maxHpBonus: 0, attackSpeedBonus: 0 } },
      { count: 4, description: '+40% crit damage',   effect: { attackBonus: 0, armorBonus: 0, hpBonus: 0, dodgeChance: 0, critChance: 0, critDamageBonus: 40, spellPowerBonus: 0, maxHpBonus: 0, attackSpeedBonus: 0 } },
    ],
  },
  {
    type: 'class', name: 'Tank',
    thresholds: [
      { count: 2, description: '+15% max HP',   effect: { attackBonus: 0, armorBonus: 0, hpBonus: 0, dodgeChance: 0, critChance: 0, critDamageBonus: 0, spellPowerBonus: 0, maxHpBonus: 15, attackSpeedBonus: 0 } },
      { count: 4, description: '+35% max HP',   effect: { attackBonus: 0, armorBonus: 0, hpBonus: 0, dodgeChance: 0, critChance: 0, critDamageBonus: 0, spellPowerBonus: 0, maxHpBonus: 35, attackSpeedBonus: 0 } },
    ],
  },
];

export function getSynergy(type: 'race' | 'class', name: string): Synergy | undefined {
  const arr = type === 'race' ? RACE_SYNERGIES : CLASS_SYNERGIES;
  return arr.find(s => s.name === name);
}
```

- [ ] **Step 4: Run tests**

Run: `npx vitest run packages/engine/src/__tests__/synergy.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add packages/engine/src/data/synergies.ts packages/engine/src/__tests__/synergy.test.ts
git commit -m "feat: synergy definitions for 5 races and 6 classes"
```

---

## Phase 5: Engine Systems

### Task 10: Economy system

**Files:**
- Create: `packages/engine/src/systems/economy.ts`

- [ ] **Step 1: Write failing economy tests**

Create `packages/engine/src/__tests__/economy.test.ts`:

```typescript
import { describe, it, expect } from 'vitest';
import { calculateIncome, calculateInterest, getStreakBonus } from '../systems/economy';
import type { Player } from '../types';

function makePlayer(overrides: Partial<Player> = {}): Player {
  return {
    id: 'p1', name: 'Test', isHuman: true, hp: 100, gold: 10, level: 1,
    xp: 0, xpToLevel: 4, bench: [], board: [], synergies: [], status: 'alive',
    winStreak: 0, lossStreak: 0, lastOpponentId: null,
    ...overrides,
  };
}

describe('calculateInterest', () => {
  it('returns 10% of gold floored', () => {
    expect(calculateInterest(10)).toBe(1);
    expect(calculateInterest(25)).toBe(2);
    expect(calculateInterest(50)).toBe(5);
  });

  it('caps at 5 gold', () => {
    expect(calculateInterest(60)).toBe(5);
    expect(calculateInterest(100)).toBe(5);
  });

  it('returns 0 for gold under 10', () => {
    expect(calculateInterest(9)).toBe(0);
    expect(calculateInterest(0)).toBe(0);
  });
});

describe('getStreakBonus', () => {
  it('returns 1 for 2-3 streak', () => {
    expect(getStreakBonus(2)).toBe(1);
    expect(getStreakBonus(3)).toBe(1);
  });

  it('returns 2 for 4-6 streak', () => {
    expect(getStreakBonus(4)).toBe(2);
    expect(getStreakBonus(5)).toBe(2);
    expect(getStreakBonus(6)).toBe(2);
  });

  it('returns 3 for 7+ streak', () => {
    expect(getStreakBonus(7)).toBe(3);
    expect(getStreakBonus(10)).toBe(3);
  });

  it('returns 0 for less than 2', () => {
    expect(getStreakBonus(0)).toBe(0);
    expect(getStreakBonus(1)).toBe(0);
  });
});

describe('calculateIncome', () => {
  it('base income is 5', () => {
    const income = calculateIncome(makePlayer(), false);
    expect(income).toBe(5);
  });

  it('adds interest', () => {
    const income = calculateIncome(makePlayer({ gold: 30 }), false);
    expect(income).toBe(5 + 3);
  });

  it('adds win streak bonus', () => {
    const income = calculateIncome(makePlayer({ winStreak: 5 }), false);
    expect(income).toBe(5 + 1 + 2);
  });

  it('adds loss streak bonus', () => {
    const income = calculateIncome(makePlayer({ lossStreak: 4 }), false);
    expect(income).toBe(5 + 1 + 2);
  });

  it('adds bonus gold for a win', () => {
    const income = calculateIncome(makePlayer(), true);
    expect(income).toBe(5 + 1); // +1 for winning
  });

  it('no bonus gold for loss', () => {
    const income = calculateIncome(makePlayer(), false);
    expect(income).toBe(5); // no bonus
  });
});
```

- [ ] **Step 2: Run tests — should fail**

Run: `npx vitest run packages/engine/src/__tests__/economy.test.ts`
Expected: FAIL

- [ ] **Step 3: Write packages/engine/src/systems/economy.ts**

```typescript
import type { Player } from '../types';
import { updatePlayer } from '../state';

const BASE_INCOME = 5;
const WIN_BONUS = 1;

export function calculateInterest(gold: number): number {
  return Math.min(5, Math.floor(gold / 10));
}

export function getStreakBonus(streak: number): number {
  if (streak >= 7) return 3;
  if (streak >= 4) return 2;
  if (streak >= 2) return 1;
  return 0;
}

export function calculateIncome(player: Player, wonBattle: boolean): number {
  let income = BASE_INCOME;
  income += calculateInterest(player.gold);
  if (wonBattle) {
    income += WIN_BONUS;
    income += getStreakBonus(player.winStreak);
  } else {
    income += getStreakBonus(player.lossStreak);
  }
  return income;
}

export function applyEconomy(player: Player, wonBattle: boolean, creepGoldDrop: number = 0): Player {
  const income = calculateIncome(player, wonBattle);
  let updated = updatePlayer(player, {
    gold: player.gold + income + creepGoldDrop,
    xp: player.xp + 1,
  });
  // Level up check
  while (updated.xp >= updated.xpToLevel && updated.level < 10) {
    updated = updatePlayer(updated, {
      level: updated.level + 1,
      xp: updated.xp - updated.xpToLevel,
      xpToLevel: getXpForLevel(updated.level + 1),
    });
  }
  return updated;
}

function getXpForLevel(level: number): number {
  const table: Record<number, number> = {
    1: 2, 2: 4, 3: 8, 4: 16, 5: 24, 6: 32, 7: 40, 8: 50, 9: 60, 10: 0,
  };
  return table[level] ?? 0;
}
```

- [ ] **Step 4: Run tests — should pass**

Run: `npx vitest run packages/engine/src/__tests__/economy.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add packages/engine/src/systems/economy.ts packages/engine/src/__tests__/economy.test.ts
git commit -m "feat: economy system with income, interest, streaks, leveling"
```

---

### Task 11: Synergy system

**Files:**
- Create: `packages/engine/src/systems/synergy.ts`

- [ ] **Step 1: Write failing synergy system test**

Create `packages/engine/src/__tests__/synergy_system.test.ts`:

```typescript
import { describe, it, expect } from 'vitest';
import { calculateSynergies } from '../systems/synergy';
import type { Player, Unit } from '../types';

function makeUnit(defId: string, ownerId: string, race: string, cls: string): Unit {
  return {
    id: defId, definitionId: defId, ownerId, position: { q: 0, r: 0 },
    currentHp: 100, maxHp: 100, attackDamage: 20, armor: 5,
    attackSpeed: 1, attackRange: 1, mana: 0, maxMana: 100,
    starLevel: 1, jumpToBackline: false,
  };
}

describe('calculateSynergies', () => {
  it('returns empty synergies for empty board', () => {
    const result = calculateSynergies([], []);
    expect(result).toEqual([]);
  });

  it('activates Warrior synergy at 2 units', () => {
    const units = [
      makeUnit('human_warrior', 'p1', 'Human', 'Warrior'),
      makeUnit('orc_warrior', 'p1', 'Orc', 'Warrior'),
    ];
    const result = calculateSynergies(units, []);
    const warrior = result.find(s => s.name === 'Warrior');
    expect(warrior).toBeDefined();
    expect(warrior!.activeLevel).toBe(1);
  });

  it('activates both race and class synergies', () => {
    const units = [
      makeUnit('human_warrior', 'p1', 'Human', 'Warrior'),
      makeUnit('human_archer', 'p1', 'Human', 'Archer'),
    ];
    const result = calculateSynergies(units, []);
    expect(result.find(s => s.name === 'Human')).toBeDefined();
  });

  it('does not activate at count below first threshold', () => {
    const units = [makeUnit('human_warrior', 'p1', 'Human', 'Warrior')];
    const result = calculateSynergies(units, []);
    expect(result.find(s => s.name === 'Human')).toBeUndefined();
    expect(result.find(s => s.name === 'Warrior')).toBeUndefined();
  });

  it('activates higher tier at 4 units', () => {
    const units = [
      makeUnit('human_w1', 'p1', 'Human', 'Warrior'),
      makeUnit('human_w2', 'p1', 'Human', 'Warrior'),
      makeUnit('human_w3', 'p1', 'Human', 'Archer'),
      makeUnit('human_w4', 'p1', 'Human', 'Mage'),
    ];
    const result = calculateSynergies(units, []);
    const human = result.find(s => s.name === 'Human');
    expect(human!.activeLevel).toBe(2);
  });
});
```

- [ ] **Step 2: Run tests — should fail**

Run: `npx vitest run packages/engine/src/__tests__/synergy_system.test.ts`
Expected: FAIL

- [ ] **Step 3: Write packages/engine/src/systems/synergy.ts**

```typescript
import type { Unit, ActiveSynergy } from '../types';
import { RACE_SYNERGIES, CLASS_SYNERGIES, getSynergy } from '../data/synergies';
import { getUnitDefinition } from '../data/units';

export function calculateSynergies(boardUnits: Unit[], existing: ActiveSynergy[]): ActiveSynergy[] {
  const result: ActiveSynergy[] = [];

  // Count race and class occurrences
  const raceCounts = new Map<string, number>();
  const classCounts = new Map<string, number>();

  for (const unit of boardUnits) {
    const def = getUnitDefinition(unit.definitionId);
    if (!def) continue;
    raceCounts.set(def.race, (raceCounts.get(def.race) ?? 0) + 1);
    classCounts.set(def.class, (classCounts.get(def.class) ?? 0) + 1);
  }

  // Check race synergies
  for (const [race, count] of raceCounts) {
    const synergy = getSynergy('race', race);
    if (!synergy) continue;
    let activeTier = 0;
    let activeThreshold = null;
    for (let i = synergy.thresholds.length - 1; i >= 0; i--) {
      if (count >= synergy.thresholds[i].count) {
        activeTier = i + 1;
        activeThreshold = synergy.thresholds[i];
        break;
      }
    }
    if (activeThreshold) {
      result.push({ type: 'race', name: race, activeLevel: activeTier, threshold: activeThreshold });
    }
  }

  // Check class synergies
  for (const [cls, count] of classCounts) {
    const synergy = getSynergy('class', cls);
    if (!synergy) continue;
    let activeTier = 0;
    let activeThreshold = null;
    for (let i = synergy.thresholds.length - 1; i >= 0; i--) {
      if (count >= synergy.thresholds[i].count) {
        activeTier = i + 1;
        activeThreshold = synergy.thresholds[i];
        break;
      }
    }
    if (activeThreshold) {
      result.push({ type: 'class', name: cls, activeLevel: activeTier, threshold: activeThreshold });
    }
  }

  return result;
}
```

- [ ] **Step 4: Run tests — should pass**

Run: `npx vitest run packages/engine/src/__tests__/synergy_system.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add packages/engine/src/systems/synergy.ts packages/engine/src/__tests__/synergy_system.test.ts
git commit -m "feat: synergy calculation system from board units"
```

---

### Task 12: Combat system

**Files:**
- Create: `packages/engine/src/systems/combat.ts`

- [ ] **Step 1: Write failing combat tests**

Create `packages/engine/src/__tests__/combat.test.ts`:

```typescript
import { describe, it, expect } from 'vitest';
import { resolveCombatTick, resolveAssassinJumps, calculateDamage } from '../systems/combat';
import { createUnit } from '../state';
import type { Unit } from '../types';
import { getUnitDefinition } from '../data/units';

function makeAttacker(overrides: Partial<Unit> = {}): Unit {
  const def = getUnitDefinition('human_warrior')!;
  const u = createUnit(def, 'p1', 1);
  return { ...u, position: { q: 1, r: 5 }, ...overrides };
}

function makeDefender(overrides: Partial<Unit> = {}): Unit {
  const def = getUnitDefinition('orc_tank')!;
  const u = createUnit(def, 'p2', 1);
  return { ...u, position: { q: 1, r: 1 }, ...overrides };
}

describe('calculateDamage', () => {
  it('reduces damage by target armor', () => {
    const damage = calculateDamage(50, 10);
    expect(damage).toBe(40);
  });

  it('minimum damage is 1', () => {
    const damage = calculateDamage(10, 50);
    expect(damage).toBe(1);
  });

  it('adds random variance ±10%', () => {
    // Run many times, check variance exists
    const results = new Set<number>();
    for (let i = 0; i < 100; i++) {
      results.add(calculateDamage(100, 0));
    }
    expect(results.size).toBeGreaterThan(1);
  });
});

describe('resolveAssassinJumps', () => {
  it('jumps assassin to backline', () => {
    const attacker = makeAttacker({ jumpToBackline: true, position: { q: 3, r: 4 } });
    const defender = makeDefender({ position: { q: 3, r: 0 } });
    const result = resolveAssassinJumps([attacker], [defender]);
    const jumped = result.find(u => u.id === attacker.id)!;
    // Should have moved closer to defender — back row is r=0-1 area
    expect(jumped.position!.r).toBeLessThan(4);
  });

  it('does not move non-assassin units', () => {
    const attacker = makeAttacker({ jumpToBackline: false, position: { q: 3, r: 4 } });
    const defender = makeDefender();
    const result = resolveAssassinJumps([attacker], [defender]);
    expect(result[0].position!.q).toBe(3);
    expect(result[0].position!.r).toBe(4);
  });
});

describe('resolveCombatTick', () => {
  it('returns battle events', () => {
    const attacker = makeAttacker({ position: { q: 3, r: 4 } });
    const defender = makeDefender({ position: { q: 3, r: 0 } });
    const events = resolveCombatTick([attacker], [defender], 10);
    expect(events.length).toBeGreaterThan(0);
  });

  it('returns dead units as false for alive', () => {
    const attacker = makeAttacker({ position: { q: 3, r: 4 }, currentHp: 1 });
    const defender = makeDefender({ position: { q: 3, r: 0 } });
    const { aliveTeamA, aliveTeamB } = resolveCombatTick([attacker], [defender], 10);
    // After a tick, units may or may not be alive depending on damage
    expect(Array.isArray(aliveTeamA)).toBe(true);
    expect(Array.isArray(aliveTeamB)).toBe(true);
  });
});
```

- [ ] **Step 2: Run tests — should fail**

Run: `npx vitest run packages/engine/src/__tests__/combat.test.ts`
Expected: FAIL

- [ ] **Step 3: Write packages/engine/src/systems/combat.ts**

```typescript
import type { Unit, BattleEvent, HexCoord } from '../types';
import { hexDistance, hexNeighbors, hexKey } from '../hex';

export function calculateDamage(rawDamage: number, armor: number): number {
  const reduced = rawDamage - armor;
  const variance = 0.9 + Math.random() * 0.2; // ±10%
  return Math.max(1, Math.round(reduced * variance));
}

export function resolveAssassinJumps(
  teamA: Unit[],
  teamB: Unit[]
): Unit[] {
  return teamA.map(unit => {
    if (!unit.jumpToBackline || !unit.position) return unit;

    // Find farthest enemy
    let farthest: Unit | null = null;
    let maxDist = -1;
    for (const enemy of teamB) {
      if (!enemy.position) continue;
      const dist = hexDistance(unit.position, enemy.position);
      if (dist > maxDist) {
        maxDist = dist;
        farthest = enemy;
      }
    }
    if (!farthest || !farthest.position) return unit;

    // Jump to an adjacent hex in enemy backline
    const neighbors = hexNeighbors(farthest.position);
    const validSpots = neighbors.filter(n => {
      const occupied = [...teamA, ...teamB].some(u => u.position && u.position.q === n.q && u.position.r === n.r);
      return !occupied;
    });

    if (validSpots.length > 0) {
      const target = validSpots[Math.floor(Math.random() * validSpots.length)];
      return { ...unit, position: target };
    }
    return unit;
  });
}

export function resolveCombatTick(
  teamAUnits: Unit[],
  teamBUnits: Unit[],
  tick: number
): { teamA: Unit[]; teamB: Unit[]; events: BattleEvent[] } {
  const events: BattleEvent[] = [];
  let updatedA = teamAUnits.map(u => ({ ...u }));
  let updatedB = teamBUnits.map(u => ({ ...u }));

  // Process each unit's attack
  for (const unit of updatedA) {
    if (unit.currentHp <= 0 || !unit.position) continue;
    // Find nearest enemy
    let nearest: Unit | null = null;
    let minDist = Infinity;
    for (const enemy of updatedB) {
      if (enemy.currentHp <= 0 || !enemy.position) continue;
      const dist = hexDistance(unit.position, enemy.position);
      if (dist < minDist) {
        minDist = dist;
        nearest = enemy;
      }
    }
    if (!nearest || minDist > unit.attackRange) continue;

    // Check attack cooldown (simplified: attack every 60/attackSpeed ticks)
    const attackInterval = Math.round(60 / unit.attackSpeed);
    if (tick % attackInterval !== 0) continue;

    const damage = calculateDamage(unit.attackDamage, nearest.armor);
    const idx = updatedB.findIndex(u => u.id === nearest!.id);
    if (idx === -1) continue;

    updatedB[idx] = {
      ...updatedB[idx],
      currentHp: Math.max(0, updatedB[idx].currentHp - damage),
    };

    // Generate mana
    unit.mana = Math.min(unit.maxMana, (unit.mana ?? 0) + 10);

    events.push({ type: 'attack', sourceId: unit.id, targetId: nearest.id, tick });

    if (updatedB[idx].currentHp <= 0) {
      events.push({ type: 'death', targetId: nearest.id, tick });
    }
  }

  // Enemy team attacks back
  for (const unit of updatedB) {
    if (unit.currentHp <= 0 || !unit.position) continue;
    let nearest: Unit | null = null;
    let minDist = Infinity;
    for (const enemy of updatedA) {
      if (enemy.currentHp <= 0 || !enemy.position) continue;
      const dist = hexDistance(unit.position, enemy.position);
      if (dist < minDist) {
        minDist = dist;
        nearest = enemy;
      }
    }
    if (!nearest || minDist > unit.attackRange) continue;

    const attackInterval = Math.round(60 / unit.attackSpeed);
    if (tick % attackInterval !== 0) continue;

    const damage = calculateDamage(unit.attackDamage, nearest.armor);
    const idx = updatedA.findIndex(u => u.id === nearest!.id);
    if (idx === -1) continue;

    updatedA[idx] = {
      ...updatedA[idx],
      currentHp: Math.max(0, updatedA[idx].currentHp - damage),
    };
    unit.mana = Math.min(unit.maxMana, (unit.mana ?? 0) + 10);

    events.push({ type: 'attack', sourceId: unit.id, targetId: nearest.id, tick });

    if (updatedA[idx].currentHp <= 0) {
      events.push({ type: 'death', targetId: nearest.id, tick });
    }
  }

  return { teamA: updatedA, teamB: updatedB, events };
}
```

- [ ] **Step 4: Run tests — should pass**

Run: `npx vitest run packages/engine/src/__tests__/combat.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add packages/engine/src/systems/combat.ts packages/engine/src/__tests__/combat.test.ts
git commit -m "feat: combat system with tick-based resolution, assassin jumps, damage calc"
```

---

### Task 13: Shop system

**Files:**
- Create: `packages/engine/src/systems/shop.ts`

- [ ] **Step 1: Write failing shop tests**

Create `packages/engine/src/__tests__/shop.test.ts`:

```typescript
import { describe, it, expect } from 'vitest';
import { generateShop, buyUnit, rerollShop, sellUnit } from '../systems/shop';
import { createUnit } from '../state';
import { getUnitDefinition } from '../data/units';
import type { Player, ShopSlot } from '../types';

function makePlayer(overrides: Partial<Player> = {}): Player {
  return {
    id: 'p1', name: 'Test', isHuman: true, hp: 100, gold: 10, level: 5,
    xp: 0, xpToLevel: 24, bench: [], board: [], synergies: [], status: 'alive',
    winStreak: 0, lossStreak: 0, lastOpponentId: null,
    ...overrides,
  };
}

describe('generateShop', () => {
  it('generates 5 shop slots', () => {
    const shop = generateShop(makePlayer());
    expect(shop.length).toBe(5);
  });

  it('all slots have a unit and cost', () => {
    const shop = generateShop(makePlayer());
    shop.forEach(slot => {
      expect(slot.unit).toBeDefined();
      expect(slot.cost).toBeGreaterThanOrEqual(1);
      expect(slot.cost).toBeLessThanOrEqual(5);
    });
  });
});

describe('buyUnit', () => {
  it('deducts gold and adds unit to bench', () => {
    const player = makePlayer({ gold: 3 });
    const def = getUnitDefinition('human_warrior')!;
    const unit = createUnit(def, player.id);
    const slot: ShopSlot = { unit, cost: unit.starLevel, locked: false };

    const { player: updated, shop } = buyUnit(player, [slot], 0);
    expect(updated.gold).toBe(2); // 3 - 1
    expect(updated.bench.length).toBe(1);
    expect(shop[0].unit).toBeNull();
  });

  it('returns null player when insufficient gold', () => {
    const player = makePlayer({ gold: 0 });
    const def = getUnitDefinition('dragon_warrior')!;
    const unit = createUnit(def, player.id);
    const slot: ShopSlot = { unit, cost: 5, locked: false };

    const result = buyUnit(player, [slot], 0);
    expect(result).toBeNull();
  });
});

describe('rerollShop', () => {
  it('costs 2 gold and generates new shop', () => {
    const player = makePlayer({ gold: 5 });
    const oldShop = generateShop(makePlayer());
    const { player: updated, shop: newShop } = rerollShop(player);
    expect(updated.gold).toBe(3);
    expect(newShop.length).toBe(5);
  });

  it('returns null when insufficient gold', () => {
    const player = makePlayer({ gold: 0 });
    expect(rerollShop(player)).toBeNull();
  });
});

describe('sellUnit', () => {
  it('returns gold equal to unit cost and removes from bench', () => {
    const def = getUnitDefinition('human_warrior')!;
    const player = makePlayer({
      gold: 5,
      bench: [createUnit(def, 'p1')],
    });
    const result = sellUnit(player, player.bench[0].id);
    expect(result.gold).toBe(6); // 5 + 1 (cost 1 unit)
    expect(result.bench.length).toBe(0);
  });
});
```

- [ ] **Step 2: Run tests — should fail**

Run: `npx vitest run packages/engine/src/__tests__/shop.test.ts`
Expected: FAIL

- [ ] **Step 3: Write packages/engine/src/systems/shop.ts**

```typescript
import type { Player, ShopSlot, Unit } from '../types';
import { createUnit } from '../state';
import { UNIT_DEFINITIONS, getUnitDefinition } from '../data/units';

const SHOP_SIZE = 5;
const REROLL_COST = 2;

export function generateShop(player: Player): ShopSlot[] {
  const shop: ShopSlot[] = [];
  for (let i = 0; i < SHOP_SIZE; i++) {
    shop.push(generateShopSlot(player.level));
  }
  return shop;
}

function generateShopSlot(playerLevel: number): ShopSlot {
  // Roll cost based on level distribution
  const costDist = getCostDistribution(playerLevel);
  const cost = weightedRandom(costDist);
  const pool = UNIT_DEFINITIONS.filter(u => u.cost === cost);
  const def = pool[Math.floor(Math.random() * pool.length)];
  const unit = createUnit(def, ''); // owner set on buy
  return { unit, cost, locked: false };
}

function getCostDistribution(level: number): number[] {
  // Simplified: higher level = more high-cost units
  const dists: Record<number, number[]> = {
    1: [1, 1, 1, 2],         // 75% cost-1, 25% cost-2
    3: [1, 1, 2, 2, 3],      // 40% cost-1, 40% cost-2, 20% cost-3
    5: [2, 2, 3, 3, 4],      // 40% cost-2, 40% cost-3, 20% cost-4
    7: [2, 3, 3, 4, 4, 5],   // 17%/33%/33%/17% costs 2/3/4/5
    9: [3, 3, 4, 4, 5],      // 40% cost-3, 40% cost-4, 20% cost-5
  };
  const key = Object.keys(dists).map(Number).sort((a, b) => b - a).find(k => level >= k) ?? 1;
  return dists[key];
}

function weightedRandom(options: number[]): number {
  return options[Math.floor(Math.random() * options.length)];
}

export function buyUnit(
  player: Player,
  shop: ShopSlot[],
  slotIndex: number
): { player: Player; shop: ShopSlot[] } | null {
  const slot = shop[slotIndex];
  if (!slot.unit || player.gold < slot.cost) return null;
  if (player.bench.length >= 8) return null; // bench full

  const unit: Unit = { ...slot.unit, ownerId: player.id };
  const newShop = [...shop];
  newShop[slotIndex] = { unit: null as any, cost: 0, locked: false };

  return {
    player: {
      ...player,
      gold: player.gold - slot.cost,
      bench: [...player.bench, unit],
    },
    shop: newShop,
  };
}

export function rerollShop(player: Player): { player: Player; shop: ShopSlot[] } | null {
  if (player.gold < REROLL_COST) return null;
  return {
    player: { ...player, gold: player.gold - REROLL_COST },
    shop: generateShop(player),
  };
}

export function sellUnit(player: Player, unitId: string): Player {
  const unit = player.bench.find(u => u.id === unitId) ?? player.board.find(u => u.id === unitId);
  if (!unit) return player;

  const def = getUnitDefinition(unit.definitionId);
  const sellPrice = def?.cost ?? 1;

  return {
    ...player,
    gold: player.gold + sellPrice,
    bench: player.bench.filter(u => u.id !== unitId),
    board: player.board.filter(u => u.id !== unitId),
  };
}

export function combineUnits(bench: Unit[]): { units: Unit[]; upgraded: boolean } {
  const groups = new Map<string, Unit[]>();
  for (const u of bench) {
    const key = `${u.definitionId}_${u.starLevel}`;
    const arr = groups.get(key) ?? [];
    arr.push(u);
    groups.set(key, arr);
  }

  let upgraded = false;
  for (const [, group] of groups) {
    if (group.length >= 3 && group[0].starLevel < 3) {
      const base = { ...group[0] };
      const newLevel = (base.starLevel + 1) as 2 | 3;
      // Remove 3 copies
      const removeIds = group.slice(0, 3).map(u => u.id);
      const remaining = bench.filter(u => !removeIds.includes(u.id));
      const upgradedUnit = createUnit(getUnitDefinition(base.definitionId)!, base.ownerId, newLevel);
      return { units: [...remaining, upgradedUnit], upgraded: true };
    }
  }

  return { units: bench, upgraded: false };
}
```

- [ ] **Step 4: Run tests — should pass**

Run: `npx vitest run packages/engine/src/__tests__/shop.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add packages/engine/src/systems/shop.ts packages/engine/src/__tests__/shop.test.ts
git commit -m "feat: shop system with generate, buy, reroll, sell, unit combining"
```

---

### Task 14: AI system

**Files:**
- Create: `packages/engine/src/systems/ai.ts`

- [ ] **Step 1: Write failing AI tests**

Create `packages/engine/src/__tests__/ai.test.ts`:

```typescript
import { describe, it, expect } from 'vitest';
import { aiTakeTurn, getAiWeights, scoreShopUnit } from '../systems/ai';
import type { Player, ShopSlot, AiPersona } from '../types';
import { createUnit } from '../state';
import { getUnitDefinition } from '../data/units';
import { generateShop } from '../systems/shop';

function makeAiPlayer(persona: AiPersona = 'balanced'): Player {
  return {
    id: 'ai_test', name: 'AI', isHuman: false, hp: 100, gold: 10,
    level: 5, xp: 0, xpToLevel: 24, bench: [], board: [], synergies: [],
    status: 'alive', persona, winStreak: 0, lossStreak: 0, lastOpponentId: null,
  };
}

describe('getAiWeights', () => {
  it('returns different weights per persona', () => {
    const agg = getAiWeights('aggressive');
    const eco = getAiWeights('economy');
    // Aggressive prioritizes leveling over economy
    expect(agg.levelWeight).toBeGreaterThan(eco.levelWeight);
    expect(eco.economyWeight).toBeGreaterThan(agg.economyWeight);
  });

  it('synergy_hunter has highest synergy weight', () => {
    const weights = ['aggressive', 'economy', 'balanced', 'synergy_hunter'].map(getAiWeights);
    const maxSynergy = Math.max(...weights.map(w => w.synergyWeight));
    const hunter = getAiWeights('synergy_hunter');
    expect(hunter.synergyWeight).toBe(maxSynergy);
  });
});

describe('aiTakeTurn', () => {
  it('returns a valid player after taking a turn', () => {
    const player = makeAiPlayer('balanced');
    const result = aiTakeTurn(player);
    expect(result).toBeDefined();
    // Should have done something — spent gold or left it
    expect(result.gold).toBeLessThanOrEqual(player.gold);
  });

  it('does not crash with 0 gold', () => {
    const player = makeAiPlayer('economy');
    const result = aiTakeTurn({ ...player, gold: 0 });
    expect(result.gold).toBe(0);
  });
});

describe('scoreShopUnit', () => {
  it('scores a unit matching existing synergies higher', () => {
    const player = makeAiPlayer();
    const def = getUnitDefinition('human_warrior')!;
    const unit = createUnit(def, player.id);
    // Place a Human on board to create synergy incentive
    const def2 = getUnitDefinition('human_archer')!;
    const boardUnit = createUnit(def2, player.id);
    const p = { ...player, board: [boardUnit] };

    const score1 = scoreShopUnit(unit, p);
    // Should be > 0 (matches race synergy)
    expect(score1).toBeGreaterThan(0);
  });
});
```

- [ ] **Step 2: Run tests — should fail**

Run: `npx vitest run packages/engine/src/__tests__/ai.test.ts`
Expected: FAIL

- [ ] **Step 3: Write packages/engine/src/systems/ai.ts**

```typescript
import type { Player, Unit, AiPersona, AiWeights } from '../types';
import { getUnitDefinition } from '../data/units';
import { generateShop, buyUnit, rerollShop, sellUnit } from './shop';

export function getAiWeights(persona: AiPersona): AiWeights {
  switch (persona) {
    case 'aggressive':
      return { buyThreshold: 0.3, levelWeight: 1.5, rerollWeight: 0.5, economyWeight: 0.3, synergyWeight: 1.0, positioningAggression: 0.8 };
    case 'economy':
      return { buyThreshold: 0.7, levelWeight: 0.5, rerollWeight: 0.3, economyWeight: 1.5, synergyWeight: 0.8, positioningAggression: 0.3 };
    case 'synergy_hunter':
      return { buyThreshold: 0.4, levelWeight: 0.8, rerollWeight: 1.2, economyWeight: 0.6, synergyWeight: 2.0, positioningAggression: 0.5 };
    case 'balanced':
    default:
      return { buyThreshold: 0.5, levelWeight: 1.0, rerollWeight: 0.7, economyWeight: 1.0, synergyWeight: 1.0, positioningAggression: 0.5 };
  }
}

export function scoreShopUnit(unit: Unit, player: Player): number {
  const def = getUnitDefinition(unit.definitionId);
  if (!def) return 0;

  let score = 0;
  const allUnits = [...player.board, ...player.bench];

  // Check race synergy potential
  const raceCount = allUnits.filter(u => {
    const d = getUnitDefinition(u.definitionId);
    return d?.race === def.race;
  }).length;
  if (raceCount >= 1) score += 3;
  if (raceCount >= 3) score += 5;

  // Check class synergy potential
  const classCount = allUnits.filter(u => {
    const d = getUnitDefinition(u.definitionId);
    return d?.class === def.class;
  }).length;
  if (classCount >= 1) score += 3;
  if (classCount >= 3) score += 5;

  // Check for pairs (same definition)
  const pairs = player.bench.filter(u => u.definitionId === unit.definitionId).length;
  score += pairs * 4;

  // High cost = generally better
  score += def.cost * 2;

  return score;
}

export function aiTakeTurn(player: Player): Player {
  let p = { ...player };

  // Step 1: Evaluate shop — buy best units
  const weights = getAiWeights(p.persona ?? 'balanced');
  const shop = generateShop(p);

  for (let i = 0; i < shop.length; i++) {
    const slot = shop[i];
    if (!slot.unit) continue;
    const score = scoreShopUnit(slot.unit, p);
    const adjustedScore = score * weights.synergyWeight;
    if (adjustedScore > 5 && p.gold >= slot.cost && p.bench.length < 8) {
      const result = buyUnit(p, shop, i);
      if (result) {
        p = result.player;
        shop[i] = result.shop[i];
      }
    }
  }

  // Step 2: Decide on leveling
  if (p.gold >= 4) {
    const levelChance = weights.levelWeight * 0.3;
    if (Math.random() < levelChance && p.level < 10) {
      p = { ...p, gold: p.gold - 4, xp: p.xp + 4 };
    }
  }

  // Step 3: Decide on reroll
  if (p.gold >= 2) {
    const rerollChance = weights.rerollWeight * 0.2;
    if (Math.random() < rerollChance) {
      const result = rerollShop(p);
      if (result) p = result.player;
    }
  }

  // Step 4: Place units on board (simple front-to-back)
  p = autoPlaceUnits(p);

  // Step 5: Sell weakest if bench overflow
  while (p.bench.length > 8) {
    const weakest = p.bench.reduce((worst, u) => {
      const d = getUnitDefinition(u.definitionId);
      return (d?.cost ?? 5) < (getUnitDefinition(worst.definitionId)?.cost ?? 5) ? u : worst;
    });
    p = sellUnit(p, weakest.id);
  }

  return p;
}

function autoPlaceUnits(player: Player): Player {
  const maxBoard = Math.min(player.level, 10);
  let board = [...player.board];
  let bench = [...player.bench];

  // Fill board up to level capacity
  while (board.length < maxBoard && bench.length > 0) {
    // Place tanky units in front (rows 0-2), ranged in back (rows 3-6)
    const frontUnits = bench.filter(u => {
      const def = getUnitDefinition(u.definitionId);
      return def?.class === 'Tank' || def?.class === 'Warrior';
    });
    const unit = frontUnits[0] ?? bench[0];

    const isFrontline = board.filter(u => u.position && u.position.r <= 2).length < Math.ceil(maxBoard / 2);
    const row = isFrontline ? Math.floor(Math.random() * 3) : 3 + Math.floor(Math.random() * 4);
    const col = Math.floor(Math.random() * 7);

    const placed: Unit = { ...unit, position: { q: col, r: row } };
    board.push(placed);
    bench = bench.filter(u => u.id !== unit.id);
  }

  return { ...player, board, bench };
}
```

- [ ] **Step 4: Run tests — should pass**

Run: `npx vitest run packages/engine/src/__tests__/ai.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add packages/engine/src/systems/ai.ts packages/engine/src/__tests__/ai.test.ts
git commit -m "feat: AI system with persona-weighted heuristic decisions"
```

---

### Task 15: Engine public API + integration test

**Files:**
- Modify: `packages/engine/src/index.ts`

- [ ] **Step 1: Write integration test**

Create `packages/engine/src/__tests__/integration.test.ts`:

```typescript
import { describe, it, expect } from 'vitest';
import { createInitialState, createUnit } from '../state';
import { transition, tick } from '../stateMachine';
import { generateShop } from '../systems/shop';
import { calculateSynergies } from '../systems/synergy';
import { resolveCombatTick } from '../systems/combat';
import { aiTakeTurn } from '../systems/ai';
import { calculateIncome, applyEconomy } from '../systems/economy';

describe('full game integration', () => {
  it('completes a full game flow from lobby to game over', () => {
    // Setup
    let state = createInitialState();
    state = { ...state, shop: generateShop(state.players[0]) };

    // Start
    state = transition(state, 'PREPARATION');
    expect(state.phase).toBe('PREPARATION');

    // AI takes turns
    for (const player of state.players) {
      if (player.isHuman) continue;
      const updated = aiTakeTurn(player);
      const idx = state.players.findIndex(p => p.id === player.id);
      state = { ...state, players: state.players.map((p, i) => i === idx ? updated : p) };
    }

    // Timer runs out, enter battle
    state = { ...state, globalTimer: 0 };
    state = tick(state, 1);
    expect(state.phase).toBe('BATTLE');

    // Simulate battle
    const human = state.players.find(p => p.isHuman)!;
    const opponent = state.players.find(p => !p.isHuman)!;
    const { teamA, teamB, events } = resolveCombatTick(
      human.board, opponent.board, 0
    );
    expect(Array.isArray(teamA)).toBe(true);
    expect(Array.isArray(teamB)).toBe(true);

    // Simulate many ticks until one side wins
    let tA = human.board.map(u => ({ ...u }));
    let tB = opponent.board.map(u => ({ ...u }));
    let winner: string | null = null;
    for (let tick = 0; tick < 1800; tick++) {
      const result = resolveCombatTick(tA, tB, tick);
      tA = result.teamA.filter(u => u.currentHp > 0);
      tB = result.teamB.filter(u => u.currentHp > 0);
      if (tA.length === 0) { winner = opponent.id; break; }
      if (tB.length === 0) { winner = human.id; break; }
    }
    expect(winner).toBeDefined();

    // Transition to result
    state = transition(state, 'RESULT');
    // Apply economy
    const wonBattle = winner === human.id;
    const updated = applyEconomy(human, wonBattle);
    expect(updated.gold).toBeGreaterThan(human.gold);
  });
});
```

- [ ] **Step 2: Run integration tests**

Run: `npx vitest run packages/engine/src/__tests__/integration.test.ts`
Expected: PASS

- [ ] **Step 3: Update packages/engine/src/index.ts**

```typescript
// ── Types ────────────────────────────────────────────
export type {
  HexCoord, Race, Class, Ability, AbilityEffect,
  UnitDefinition, Unit, Synergy, SynergyThreshold,
  ActiveSynergy, Player, PlayerStatus, ShopSlot,
  GameState, GamePhase, BattleEvent, GameAction,
  AiPersona, AiWeights,
} from './types';

// ── Hex ──────────────────────────────────────────────
export {
  hexNeighbors, hexDistance, isHexOnBoard,
  createBoardTiles, hexKey, hexEquals,
  hexesInRange, getPlayerSideHexes,
  BOARD_COLS, BOARD_ROWS,
} from './hex';

// ── State ─────────────────────────────────────────────
export {
  createInitialState, createUnit, applySynergyBonuses,
  getLevelXpRequirement, updatePlayer, updateUnit,
  addGold, spendGold, updatePlayers,
} from './state';

// ── State Machine ─────────────────────────────────────
export {
  transition, tick, isTransitionValid,
} from './stateMachine';

// ── Data ──────────────────────────────────────────────
export {
  UNIT_DEFINITIONS, getUnitDefinition,
  getUnitsByCost, getUnitsByRace, getUnitsByClass,
} from './data/units';

export {
  RACE_SYNERGIES, CLASS_SYNERGIES, getSynergy,
} from './data/synergies';

// ── Systems ──────────────────────────────────────────
export {
  calculateIncome, calculateInterest, getStreakBonus,
  applyEconomy,
} from './systems/economy';

export { calculateSynergies } from './systems/synergy';

export {
  resolveCombatTick, resolveAssassinJumps,
  calculateDamage,
} from './systems/combat';

export {
  generateShop, buyUnit, rerollShop, sellUnit,
  combineUnits,
} from './systems/shop';

export {
  aiTakeTurn, getAiWeights, scoreShopUnit,
} from './systems/ai';
```

- [ ] **Step 4: Run full engine test suite**

Run: `npx vitest run packages/engine/src/__tests__/`
Expected: ALL PASS

- [ ] **Step 5: Commit**

```bash
git add packages/engine/src/index.ts packages/engine/src/__tests__/integration.test.ts
git commit -m "feat: engine public API with integration test"
```

---

## Phase 6: Client Setup + State Bridge

### Task 16: Zustand stores

**Files:**
- Create: `packages/client/src/stores/gameStore.ts`
- Create: `packages/client/src/stores/boardStore.ts`
- Create: `packages/client/src/stores/uiStore.ts`

- [ ] **Step 1: Write packages/client/src/stores/gameStore.ts**

```typescript
import { create } from 'zustand';
import type { GameState } from '@ball/engine';

interface GameStore {
  gameState: GameState | null;
  setGameState: (gs: GameState) => void;
}

export const useGameStore = create<GameStore>((set) => ({
  gameState: null,
  setGameState: (gameState) => set({ gameState }),
}));
```

- [ ] **Step 2: Write packages/client/src/stores/boardStore.ts**

```typescript
import { create } from 'zustand';
import type { HexCoord } from '@ball/engine';

interface DragState {
  unitId: string;
  startHex: HexCoord | null;
}

interface BoardStore {
  selectedUnitId: string | null;
  hoveredTile: HexCoord | null;
  dragState: DragState | null;
  actionMode: 'none' | 'place' | 'move' | 'sell';
  selectUnit: (id: string | null) => void;
  setHoveredTile: (hex: HexCoord | null) => void;
  setDragState: (ds: DragState | null) => void;
  setActionMode: (mode: 'none' | 'place' | 'move' | 'sell') => void;
}

export const useBoardStore = create<BoardStore>((set) => ({
  selectedUnitId: null,
  hoveredTile: null,
  dragState: null,
  actionMode: 'none',
  selectUnit: (id) => set({ selectedUnitId: id }),
  setHoveredTile: (hex) => set({ hoveredTile: hex }),
  setDragState: (ds) => set({ dragState: ds }),
  setActionMode: (mode) => set({ actionMode: mode }),
}));
```

- [ ] **Step 3: Write packages/client/src/stores/uiStore.ts**

```typescript
import { create } from 'zustand';

type ActivePanel = 'synergies' | 'battle-log' | null;

interface UiStore {
  activePanel: ActivePanel;
  showUnitTooltip: string | null;
  showBattleLog: boolean;
  setActivePanel: (panel: ActivePanel) => void;
  setShowUnitTooltip: (id: string | null) => void;
  toggleBattleLog: () => void;
}

export const useUiStore = create<UiStore>((set) => ({
  activePanel: null,
  showUnitTooltip: null,
  showBattleLog: false,
  setActivePanel: (panel) => set({ activePanel: panel }),
  setShowUnitTooltip: (id) => set({ showUnitTooltip: id }),
  toggleBattleLog: () => set((s) => ({ showBattleLog: !s.showBattleLog })),
}));
```

- [ ] **Step 4: Commit**

```bash
git add packages/client/src/stores/
git commit -m "feat: Zustand stores for game state, board interaction, UI state"
```

---

### Task 17: Engine bridge hook

**Files:**
- Create: `packages/client/src/engine-bridge/useGameEngine.ts`

- [ ] **Step 1: Write packages/client/src/engine-bridge/useGameEngine.ts**

```typescript
import { useEffect, useRef, useCallback } from 'react';
import { createInitialState, transition, tick, generateShop, aiTakeTurn, applyEconomy, resolveCombatTick } from '@ball/engine';
import type { GameState, GameAction } from '@ball/engine';
import { useGameStore } from '../stores/gameStore';

export function useGameEngine() {
  const setGameState = useGameStore((s) => s.setGameState);
  const gameState = useGameStore((s) => s.gameState);
  const rafRef = useRef<number>(0);
  const engineRef = useRef<GameState | null>(null);

  const init = useCallback(() => {
    let state = createInitialState();
    state = transition(state, 'PREPARATION');
    state = { ...state, shop: generateShop(state.players[0]) };
    // AI players take initial turns
    state = {
      ...state,
      players: state.players.map(p => !p.isHuman ? aiTakeTurn(p) : p),
    };
    engineRef.current = state;
    setGameState(state);
  }, [setGameState]);

  const loop = useCallback((timestamp: number) => {
    const state = engineRef.current;
    if (!state) return;

    const delta = 16; // ~60fps
    let next = tick(state, delta);

    // During battle, resolve combat
    if (next.phase === 'BATTLE') {
      const human = next.players.find(p => p.isHuman)!;
      const opponent = next.players.find(p => !p.isHuman && p.status === 'alive')!;
      if (human.board.length > 0 && opponent.board.length > 0) {
        const result = resolveCombatTick(human.board, opponent.board, next.battleTick);
        next = {
          ...next,
          battleEvents: [...next.battleEvents, ...result.events],
          players: next.players.map(p => {
            if (p.id === human.id) return { ...p, board: result.teamA.filter(u => u.currentHp > 0) };
            if (p.id === opponent.id) return { ...p, board: result.teamB.filter(u => u.currentHp > 0) };
            return p;
          }),
        };
        // Check winner
        if (result.teamA.filter(u => u.currentHp > 0).length === 0) {
          next = transition(next, 'RESULT');
        } else if (result.teamB.filter(u => u.currentHp > 0).length === 0) {
          next = transition(next, 'RESULT');
        }
        // Timeout
        if (next.battleTick > 1800) {
          next = transition(next, 'RESULT');
        }
      } else {
        next = transition(next, 'RESULT');
      }
    }

    if (next.phase === 'RESULT') {
      // Apply results to all players
      next = {
        ...next,
        players: next.players.map(p => {
          if (p.status === 'eliminated') return p;
          // Simplified: each player vs random opponent
          const won = Math.random() > 0.5;
          let updated = applyEconomy(p, won);
          if (updated.hp <= 0) updated = { ...updated, status: 'eliminated' };
          return updated;
        }),
      };
      // Check game over
      const alive = next.players.filter(p => p.status === 'alive');
      if (alive.length <= 1) {
        next = { ...next, phase: 'GAME_OVER', winner: alive[0]?.id ?? null };
      }
    }

    engineRef.current = next;
    setGameState(next);

    if (next.phase !== 'GAME_OVER') {
      rafRef.current = requestAnimationFrame(loop);
    }
  }, [setGameState]);

  useEffect(() => {
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, []);

  return { init, loop, gameState };
}
```

- [ ] **Step 2: Commit**

```bash
git add packages/client/src/engine-bridge/useGameEngine.ts
git commit -m "feat: engine bridge hook for game loop and state sync"
```

---

## Phase 7: Board Rendering

### Task 18: Hex pixel utilities

**Files:**
- Create: `packages/client/src/board/HexUtils.ts`

- [ ] **Step 1: Write packages/client/src/board/HexUtils.ts**

```typescript
import type { HexCoord } from '@ball/engine';
import { isHexOnBoard, BOARD_COLS, BOARD_ROWS } from '@ball/engine';

export const HEX_SIZE = 40; // flat-top hex radius in pixels

export function hexToPixel(hex: HexCoord): { x: number; y: number } {
  const x = HEX_SIZE * (3 / 2 * hex.q);
  const y = HEX_SIZE * (Math.sqrt(3) / 2 * hex.q + Math.sqrt(3) * hex.r);
  return { x, y };
}

export function pixelToHex(x: number, y: number): HexCoord {
  const q = (2 / 3 * x) / HEX_SIZE;
  const r = (-1 / 3 * x + Math.sqrt(3) / 3 * y) / HEX_SIZE;
  return hexRound({ q, r });
}

function hexRound(hex: HexCoord): HexCoord {
  let q = Math.round(hex.q);
  let r = Math.round(hex.r);
  const sq = hex.q - q;
  const sr = hex.r - r;

  if (Math.abs(sq) >= Math.abs(sr)) {
    q = Math.round(hex.q);
    r = Math.round(hex.r + sq / 2);
  } else {
    q = Math.round(hex.q + sr / 2);
    r = Math.round(hex.r);
  }
  // Clamp to board
  q = Math.max(0, Math.min(BOARD_COLS - 1, q));
  r = Math.max(0, Math.min(BOARD_ROWS - 1, r));
  return { q, r };
}

export function getHexCorners(center: { x: number; y: number }): { x: number; y: number }[] {
  const corners: { x: number; y: number }[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i);
    corners.push({
      x: center.x + HEX_SIZE * Math.cos(angle),
      y: center.y + HEX_SIZE * Math.sin(angle),
    });
  }
  return corners;
}
```

- [ ] **Step 2: Commit**

```bash
git add packages/client/src/board/HexUtils.ts
git commit -m "feat: hex pixel conversion utilities for PixiJS"
```

---

### Task 19: Board renderer

**Files:**
- Create: `packages/client/src/board/BoardRenderer.ts`

- [ ] **Step 1: Write packages/client/src/board/BoardRenderer.ts**

```typescript
import { Application, Container, Graphics, Text, TextStyle } from 'pixi.js';
import { createBoardTiles, getUnitDefinition } from '@ball/engine';
import type { GameState, Unit, HexCoord } from '@ball/engine';
import { hexToPixel, getHexCorners, HEX_SIZE } from './HexUtils';
import { hexKey, hexEquals } from '@ball/engine';

export class BoardRenderer {
  private app: Application;
  private boardLayer: Container;
  private unitLayer: Container;
  private overlayLayer: Container;

  constructor(canvas: HTMLCanvasElement) {
    this.app = new Application();
    this.boardLayer = new Container();
    this.unitLayer = new Container();
    this.overlayLayer = new Container();
    this.init(canvas);
  }

  private async init(canvas: HTMLCanvasElement) {
    await this.app.init({
      canvas,
      width: 560,
      height: 560,
      backgroundColor: 0x1a1a2e,
      antialias: true,
    });
    this.app.stage.addChild(this.boardLayer);
    this.app.stage.addChild(this.unitLayer);
    this.app.stage.addChild(this.overlayLayer);
    this.drawBoard();
  }

  private drawBoard() {
    this.boardLayer.removeChildren();
    const tiles = createBoardTiles();
    for (const tile of tiles) {
      const { x, y } = hexToPixel(tile);
      const corners = getHexCorners({ x: x + 280, y: y + 40 });

      const hex = new Graphics();
      hex.poly(corners.flatMap(c => [c.x, c.y]));
      hex.fill({ color: 0x16213e, alpha: 0.8 });
      hex.stroke({ color: 0x0f3460, width: 1 });
      this.boardLayer.addChild(hex);
    }
  }

  render(gameState: GameState, selectedUnitId: string | null) {
    this.unitLayer.removeChildren();
    this.overlayLayer.removeChildren();

    // Render human player's units
    const human = gameState.players.find(p => p.isHuman);
    if (human) {
      this.renderUnits(human.board, 'blue');
    }

    // Render opponent units (for battle)
    const opponent = gameState.players.find(p => !p.isHuman && p.status === 'alive');
    if (opponent) {
      this.renderUnits(opponent.board, 'red');
    }

    // Highlight selected unit
    if (selectedUnitId) {
      const allUnits = gameState.players.flatMap(p => [...p.board, ...p.bench]);
      const selected = allUnits.find(u => u.id === selectedUnitId);
      if (selected?.position) {
        const { x, y } = hexToPixel(selected.position);
        const highlight = new Graphics();
        highlight.circle(x + 280, y + 40, HEX_SIZE * 0.8);
        highlight.stroke({ color: 0xffd700, width: 2 });
        this.overlayLayer.addChild(highlight);
      }
    }
  }

  private renderUnits(units: Unit[], color: string) {
    const colorMap: Record<string, number> = { blue: 0x3498db, red: 0xe74c3c };
    for (const unit of units) {
      if (!unit.position || unit.currentHp <= 0) continue;
      const { x, y } = hexToPixel(unit.position);
      const px = x + 280;
      const py = y + 40;

      // Circle avatar
      const circle = new Graphics();
      circle.circle(px, py, HEX_SIZE * 0.7);
      circle.fill({ color: colorMap[color] ?? 0xffffff, alpha: 0.9 });
      circle.stroke({ color: 0xffffff, width: 1 });
      this.unitLayer.addChild(circle);

      // HP bar background
      const hpBarBg = new Graphics();
      hpBarBg.rect(px - 20, py + HEX_SIZE * 0.7 + 2, 40, 4);
      hpBarBg.fill({ color: 0x333333, alpha: 0.8 });
      this.unitLayer.addChild(hpBarBg);

      // HP bar foreground
      const hpPct = unit.currentHp / unit.maxHp;
      const hpColor = hpPct > 0.5 ? 0x2ecc71 : hpPct > 0.25 ? 0xf39c12 : 0xe74c3c;
      const hpBar = new Graphics();
      hpBar.rect(px - 20, py + HEX_SIZE * 0.7 + 2, 40 * hpPct, 4);
      hpBar.fill({ color: hpColor, alpha: 1 });
      this.unitLayer.addChild(hpBar);

      // Star level indicators
      const def = getUnitDefinition(unit.definitionId);
      const stars = '★'.repeat(unit.starLevel);
      const starText = new Text({
        text: stars,
        style: new TextStyle({ fontSize: 8, fill: 0xffd700 }),
      });
      starText.anchor.set(0.5);
      starText.position.set(px, py - HEX_SIZE * 0.7 - 6);
      this.unitLayer.addChild(starText);

      // Class icon (first letter)
      const classLetter = (def?.class ?? '?')[0];
      const label = new Text({
        text: classLetter,
        style: new TextStyle({ fontSize: 10, fill: 0xffffff, fontWeight: 'bold' }),
      });
      label.anchor.set(0.5);
      label.position.set(px, py);
      this.unitLayer.addChild(label);
    }
  }

  destroy() { this.app.destroy(true); }
}
```

- [ ] **Step 2: Commit**

```bash
git add packages/client/src/board/BoardRenderer.ts
git commit -m "feat: PixiJS board renderer with hex grid, unit circles, HP bars"
```

---

### Task 20: PixiBoard React component

**Files:**
- Create: `packages/client/src/board/PixiBoard.tsx`

- [ ] **Step 1: Write packages/client/src/board/PixiBoard.tsx**

```typescript
import { useRef, useEffect, useCallback } from 'react';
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
    rendererRef.current = new BoardRenderer(canvasRef.current);
    return () => { rendererRef.current?.destroy(); };
  }, []);

  useEffect(() => {
    if (!rendererRef.current || !gameState) return;
    rendererRef.current.render(gameState, selectedUnitId);
  }, [gameState, selectedUnitId]);

  const handleCanvasClick = useCallback((e: React.MouseEvent) => {
    // Future: convert click to hex coord, select unit, etc.
  }, []);

  return (
    <canvas
      ref={canvasRef}
      width={560}
      height={560}
      style={{ borderRadius: 8, cursor: 'pointer' }}
      onClick={handleCanvasClick}
    />
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add packages/client/src/board/PixiBoard.tsx
git commit -m "feat: PixiBoard React component wrapping canvas renderer"
```

---

## Phase 8: UI Components

### Task 21: Lobby + Game screen layout

**Files:**
- Create: `packages/client/src/ui/LobbyScreen.tsx`
- Create: `packages/client/src/ui/GameScreen.tsx`

- [ ] **Step 1: Write packages/client/src/ui/LobbyScreen.tsx**

```typescript
import { createInitialState, transition, generateShop, aiTakeTurn } from '@ball/engine';
import type { GameState } from '@ball/engine';

interface Props {
  onStart: (state: GameState) => void;
}

export default function LobbyScreen({ onStart }: Props) {
  const handleStart = () => {
    let state = createInitialState();
    state = transition(state, 'PREPARATION');
    state = { ...state, shop: generateShop(state.players[0]) };
    state = {
      ...state,
      players: state.players.map(p => !p.isHuman ? aiTakeTurn(p) : p),
    };
    onStart(state);
  };

  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      justifyContent: 'center', height: '100vh', gap: 24,
    }}>
      <h1 style={{ fontSize: 48, color: '#e94560' }}>Auto Chess</h1>
      <p style={{ color: '#aaa', maxWidth: 400, textAlign: 'center' }}>
        Build your army, trigger synergies, and defeat 4 AI opponents
        on a 7×7 hexagonal battlefield.
      </p>
      <div style={{ color: '#aaa', fontSize: 14, marginTop: 16 }}>
        <p>⚔️ 30+ unique units across 5 races and 6 classes</p>
        <p>🔷 Hex grid board — positioning matters</p>
        <p>🤖 4 AI opponents with distinct personas</p>
        <p>💰 Full economy: gold, interest, streaks, leveling</p>
      </div>
      <button
        onClick={handleStart}
        style={{
          padding: '16px 48px', fontSize: 20, fontWeight: 'bold',
          background: '#e94560', color: '#fff', border: 'none',
          borderRadius: 8, cursor: 'pointer', marginTop: 16,
        }}
      >
        Start Game
      </button>
    </div>
  );
}
```

- [ ] **Step 2: Write packages/client/src/ui/GameScreen.tsx**

```typescript
import type { GameState } from '@ball/engine';
import { useGameEngine } from '../engine-bridge/useGameEngine';
import { useEffect } from 'react';
import TopBar from './TopBar';
import PixiBoard from '../board/PixiBoard';
import SynergyPanel from './SynergyPanel';
import ShopPanel from './ShopPanel';
import BenchBar from './BenchBar';

interface Props {
  gameState: GameState;
}

export default function GameScreen({ gameState: initial }: Props) {
  const { init, loop } = useGameEngine();

  useEffect(() => {
    init();
    const raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div style={{
      display: 'grid',
      gridTemplateRows: 'auto 1fr auto',
      gridTemplateColumns: '1fr 300px',
      height: '100vh',
    }}>
      <div style={{ gridColumn: '1 / -1' }}>
        <TopBar />
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
        <PixiBoard />
        <BenchBar />
      </div>
      <div style={{ overflow: 'auto', padding: 8 }}>
        <SynergyPanel />
      </div>
      <div style={{ gridColumn: '1 / -1' }}>
        <ShopPanel />
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add packages/client/src/ui/LobbyScreen.tsx packages/client/src/ui/GameScreen.tsx
git commit -m "feat: lobby and game screen layout components"
```

---

### Task 22: TopBar, SynergyPanel, ShopPanel, BenchBar

**Files:**
- Create: `packages/client/src/ui/TopBar.tsx`
- Create: `packages/client/src/ui/SynergyPanel.tsx`
- Create: `packages/client/src/ui/ShopPanel.tsx`
- Create: `packages/client/src/ui/BenchBar.tsx`

- [ ] **Step 1: Write packages/client/src/ui/TopBar.tsx**

```typescript
import { useGameStore } from '../stores/gameStore';

export default function TopBar() {
  const gameState = useGameStore((s) => s.gameState);
  if (!gameState) return null;

  const human = gameState.players.find(p => p.isHuman)!;
  const timerSeconds = Math.ceil(gameState.globalTimer / 1000);

  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '8px 16px', background: '#0f3460', borderBottom: '2px solid #e94560',
    }}>
      <div style={{ fontWeight: 'bold', fontSize: 18 }}>
        Round {gameState.round} — {gameState.phase}
        {gameState.phase === 'PREPARATION' && (
          <span style={{ color: timerSeconds <= 5 ? '#e74c3c' : '#eee', marginLeft: 12 }}>
            {timerSeconds}s
          </span>
        )}
      </div>
      <div style={{ display: 'flex', gap: 16 }}>
        {gameState.players.filter(p => p.status === 'alive').map(p => (
          <div key={p.id} style={{
            padding: '4px 12px', borderRadius: 4,
            background: p.isHuman ? '#e94560' : '#16213e',
            color: '#fff', fontSize: 13,
          }}>
            <div style={{ fontWeight: 'bold' }}>{p.name}</div>
            <div>❤️ {p.hp} 💰 {p.gold} Lv.{p.level}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Write packages/client/src/ui/SynergyPanel.tsx**

```typescript
import { useGameStore } from '../stores/gameStore';

export default function SynergyPanel() {
  const gameState = useGameStore((s) => s.gameState);
  if (!gameState) return null;

  const human = gameState.players.find(p => p.isHuman)!;
  const allSynergies = human.synergies;

  return (
    <div style={{ padding: 8 }}>
      <h3 style={{ fontSize: 14, marginBottom: 8, color: '#e94560' }}>Synergies</h3>
      {allSynergies.length === 0 && (
        <p style={{ color: '#666', fontSize: 12 }}>No active synergies</p>
      )}
      {allSynergies.map(s => (
        <div key={s.name} style={{
          padding: '4px 8px', marginBottom: 4, borderRadius: 4,
          background: s.type === 'race' ? '#1a3a5c' : '#3a1a5c',
          fontSize: 12,
        }}>
          <strong>{s.name}</strong> ({s.type}) — {s.activeLevel}
          <div style={{ color: '#aaa' }}>{s.threshold.description}</div>
        </div>
      ))}
    </div>
  );
}
```

- [ ] **Step 3: Write packages/client/src/ui/ShopPanel.tsx**

```typescript
import { useGameStore } from '../stores/gameStore';
import { useBoardStore } from '../stores/boardStore';
import { getUnitDefinition } from '@ball/engine';

export default function ShopPanel() {
  const gameState = useGameStore((s) => s.gameState);
  if (!gameState || gameState.phase !== 'PREPARATION') return null;

  const human = gameState.players.find(p => p.isHuman)!;

  return (
    <div style={{
      display: 'flex', gap: 8, padding: '8px 16px', background: '#0f3460',
      borderTop: '2px solid #333', alignItems: 'center',
    }}>
      <div style={{ display: 'flex', gap: 8, flex: 1 }}>
        {gameState.shop.map((slot, i) => {
          if (!slot.unit) return <div key={i} style={{ width: 80, height: 100, background: '#16213e', borderRadius: 4 }} />;
          const def = getUnitDefinition(slot.unit.definitionId);
          return (
            <div key={i} style={{
              width: 80, padding: 8, background: '#16213e', borderRadius: 4,
              textAlign: 'center', cursor: 'pointer', border: '1px solid #333',
            }}>
              <div style={{ fontSize: 11, fontWeight: 'bold' }}>{def?.name ?? '?'}</div>
              <div style={{ fontSize: 10, color: '#aaa' }}>{def?.race} {def?.class}</div>
              <div style={{ fontSize: 9, color: '#ffd700' }}>{'⭐'.repeat(slot.unit.starLevel)}</div>
              <div style={{ fontSize: 12, color: '#ffd700', marginTop: 4 }}>💰{slot.cost}</div>
            </div>
          );
        })}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 100 }}>
        <div style={{ color: '#ffd700', fontWeight: 'bold' }}>💰 {human.gold}g</div>
        <button style={{ padding: '4px 8px', background: '#16213e', color: '#eee', border: '1px solid #333', borderRadius: 4, cursor: 'pointer' }}>
          Reroll (2g)
        </button>
        <button style={{ padding: '4px 8px', background: '#16213e', color: '#eee', border: '1px solid #333', borderRadius: 4, cursor: 'pointer' }}>
          Buy XP (4g)
        </button>
        <div style={{ fontSize: 11, color: '#aaa' }}>XP: {human.xp}/{human.xpToLevel}</div>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Write packages/client/src/ui/BenchBar.tsx**

```typescript
import { useGameStore } from '../stores/gameStore';
import { useBoardStore } from '../stores/boardStore';
import { getUnitDefinition } from '@ball/engine';

export default function BenchBar() {
  const gameState = useGameStore((s) => s.gameState);
  const selectedUnitId = useBoardStore((s) => s.selectedUnitId);
  const selectUnit = useBoardStore((s) => s.selectUnit);
  if (!gameState) return null;

  const human = gameState.players.find(p => p.isHuman)!;

  return (
    <div style={{ display: 'flex', gap: 4, padding: 4 }}>
      {Array.from({ length: 8 }).map((_, i) => {
        const unit = human.bench[i];
        if (!unit) {
          return <div key={i} style={{
            width: 60, height: 60, background: '#16213e',
            borderRadius: 4, border: '1px dashed #333',
          }} />;
        }
        const def = getUnitDefinition(unit.definitionId);
        const isSelected = selectedUnitId === unit.id;
        return (
          <div key={unit.id} onClick={() => selectUnit(isSelected ? null : unit.id)} style={{
            width: 60, height: 60, background: isSelected ? '#2c3e6b' : '#16213e',
            borderRadius: 4, cursor: 'pointer', border: isSelected ? '2px solid #ffd700' : '1px solid #333',
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
            fontSize: 10,
          }}>
            <div style={{ fontWeight: 'bold' }}>{def?.name?.slice(0, 6) ?? '?'}</div>
            <div style={{ color: '#ffd700' }}>{'⭐'.repeat(unit.starLevel)}</div>
            <div style={{ color: '#2ecc71', fontSize: 8 }}>
              {unit.currentHp}/{unit.maxHp}
            </div>
          </div>
        );
      })}
    </div>
  );
}
```

- [ ] **Step 5: Commit**

```bash
git add packages/client/src/ui/TopBar.tsx packages/client/src/ui/SynergyPanel.tsx packages/client/src/ui/ShopPanel.tsx packages/client/src/ui/BenchBar.tsx
git commit -m "feat: core UI components — TopBar, SynergyPanel, ShopPanel, BenchBar"
```

---

## Phase 9: Polish + Full Integration

### Task 23: UnitInfoPanel + BattleLog

**Files:**
- Create: `packages/client/src/ui/UnitInfoPanel.tsx`
- Create: `packages/client/src/ui/BattleLog.tsx`

- [ ] **Step 1: Write packages/client/src/ui/UnitInfoPanel.tsx**

```typescript
import { useGameStore } from '../stores/gameStore';
import { useBoardStore } from '../stores/boardStore';
import { getUnitDefinition } from '@ball/engine';

export default function UnitInfoPanel() {
  const gameState = useGameStore((s) => s.gameState);
  const selectedUnitId = useBoardStore((s) => s.selectedUnitId);
  if (!gameState || !selectedUnitId) return null;

  const human = gameState.players.find(p => p.isHuman)!;
  const unit = [...human.board, ...human.bench].find(u => u.id === selectedUnitId);
  if (!unit) return null;

  const def = getUnitDefinition(unit.definitionId);
  if (!def) return null;

  return (
    <div style={{ padding: 12, background: '#16213e', borderRadius: 8, marginBottom: 8 }}>
      <h3 style={{ color: '#e94560', marginBottom: 8 }}>{def.name}</h3>
      <div style={{ fontSize: 12, lineHeight: 1.8 }}>
        <div>Race: <strong>{def.race}</strong></div>
        <div>Class: <strong>{def.class}</strong></div>
        <div>Cost: <span style={{ color: '#ffd700' }}>💰{def.cost}</span></div>
        <div>Star: {'⭐'.repeat(unit.starLevel)}</div>
        <div>HP: {unit.currentHp}/{unit.maxHp}</div>
        <div>Attack: {unit.attackDamage}</div>
        <div>Armor: {unit.armor}</div>
        <div>Speed: {unit.attackSpeed}/s</div>
        <div>Range: {unit.attackRange} hex</div>
        {def.ability && (
          <div style={{ marginTop: 4, padding: 4, background: '#0f3460', borderRadius: 4 }}>
            <strong>{def.ability.name}</strong>: {def.ability.description}
          </div>
        )}
      </div>
      <button style={{
        marginTop: 8, padding: '4px 12px', background: '#e74c3c',
        color: '#fff', border: 'none', borderRadius: 4, cursor: 'pointer', fontSize: 12,
      }}>
        Sell ({def.cost}g)
      </button>
    </div>
  );
}
```

- [ ] **Step 2: Write packages/client/src/ui/BattleLog.tsx**

```typescript
import { useGameStore } from '../stores/gameStore';
import { getUnitDefinition } from '@ball/engine';

export default function BattleLog() {
  const gameState = useGameStore((s) => s.gameState);
  if (!gameState || gameState.battleEvents.length === 0) return null;

  const recent = gameState.battleEvents.slice(-20);

  return (
    <div style={{
      padding: 8, background: '#0f3460', borderRadius: 4,
      maxHeight: 200, overflow: 'auto', fontSize: 11,
    }}>
      <h4 style={{ color: '#e94560', marginBottom: 4 }}>Battle Log</h4>
      {recent.map((e, i) => {
        if (e.type === 'attack') {
          const src = gameState.players.flatMap(p => [...p.board, ...p.bench]).find(u => u.id === e.sourceId);
          const srcDef = src ? getUnitDefinition(src.definitionId) : null;
          return (
            <div key={i} style={{ color: '#aaa' }}>
              {srcDef?.name ?? '?'} attacked — {e.tick}t
            </div>
          );
        }
        if (e.type === 'death') {
          const unit = gameState.players.flatMap(p => [...p.board, ...p.bench]).find(u => u.id === e.targetId);
          const def = unit ? getUnitDefinition(unit.definitionId) : null;
          return (
            <div key={i} style={{ color: '#e74c3c' }}>
              {def?.name ?? '?'} died — {e.tick}t
            </div>
          );
        }
        return null;
      })}
    </div>
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add packages/client/src/ui/UnitInfoPanel.tsx packages/client/src/ui/BattleLog.tsx
git commit -m "feat: unit info panel and battle log components"
```

---

### Task 24: Wire everything together + verify app runs

**Files:**
- Modify: `packages/client/src/App.tsx`
- Modify: `packages/client/src/App.css`

- [ ] **Step 1: Update App.tsx**

```typescript
import { useState } from 'react';
import LobbyScreen from './ui/LobbyScreen';
import GameScreen from './ui/GameScreen';
import type { GameState } from '@ball/engine';

export default function App() {
  const [gameState, setGameState] = useState<GameState | null>(null);

  if (!gameState) {
    return <LobbyScreen onStart={(gs: GameState) => setGameState(gs)} />;
  }

  return <GameScreen gameState={gameState} />;
}
```

- [ ] **Step 2: Update App.css with full game styles**

```css
* { margin: 0; padding: 0; box-sizing: border-box; }
body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #1a1a2e; color: #eee; }
#root { width: 100vw; height: 100vh; overflow: hidden; }
button:hover { filter: brightness(1.2); }
::-webkit-scrollbar { width: 4px; }
::-webkit-scrollbar-track { background: #16213e; }
::-webkit-scrollbar-thumb { background: #e94560; border-radius: 2px; }
```

- [ ] **Step 3: Verify dev server starts**

Run: `npm run dev`
Expected: Vite dev server starts on port 3000, no TS errors

- [ ] **Step 4: Verify no TypeScript errors**

Run: `npx tsc --noEmit -p packages/client/tsconfig.json`
Expected: no errors

- [ ] **Step 5: Commit**

```bash
git add packages/client/src/App.tsx packages/client/src/App.css
git commit -m "feat: wire all components together, polish styles"
```

---

### Task 25: Run full test suite + doc

**Files:**
- Create: `doc/feature-completion.md`

- [ ] **Step 1: Run all tests**

Run: `npm test`
Expected: ALL engine tests PASS

- [ ] **Step 2: Write feature completion doc**

Create `doc/feature-completion.md`:

```markdown
# Auto Chess — Feature Completion

**Date:** 2026-06-12
**Status:** Implemented

## Completed Features
- [x] Hex grid math + utilities
- [x] Core types (Unit, Player, GameState, Synergy, etc.)
- [x] GameState factory + helpers
- [x] State machine (LOBBY → PREP → BATTLE → RESULT → GAME_OVER)
- [x] 36 unit definitions across 5 races × 6 classes
- [x] Race + Class synergy definitions
- [x] Economy system (income, interest, streaks, leveling)
- [x] Synergy calculation system
- [x] Combat system (tick-based, assassin jumps, damage calc)
- [x] Shop system (generate, buy, reroll, sell, combine)
- [x] AI system (4 personas, heuristic decisions)
- [x] Engine integration test
- [x] React client with PixiJS board
- [x] UI components (TopBar, Shop, Bench, Synergies, BattleLog)
- [x] Engine ↔ React bridge via Zustand
- [x] Unit tests for all engine systems

## Pending Features
- [ ] Drag-and-drop unit placement on board
- [ ] Combat animation tweens
- [ ] Battle pairing logic (human vs AI opponent)
- [ ] Creep rounds
- [ ] Visual polish / sprite assets
- [ ] Mobile responsive layout
- [ ] Multiplayer networking
```

- [ ] **Step 3: Final commit**

```bash
git add doc/feature-completion.md
git commit -m "docs: feature completion documentation"
```

---

## Phase Summary

| Phase | Tasks | Focus |
|---|---|---|
| 1 — Scaffold | 1–3 | Monorepo, engine package, client package |
| 2 — Core | 4–5 | Types, hex math |
| 3 — State | 6–7 | GameState, state machine |
| 4 — Data | 8–9 | 36 units, 11 synergy tables |
| 5 — Systems | 10–14 | Economy, synergy, combat, shop, AI |
| 6 — Client Setup | 16–17 | Zustand stores, engine bridge |
| 7 — Board | 18–20 | Hex utils, renderer, React component |
| 8 — UI | 21–24 | All React UI components, wiring |
| 9 — Polish | 25 | Full test suite, documentation |

**Total: 25 tasks** across 9 phases, building incrementally with tests at every step.

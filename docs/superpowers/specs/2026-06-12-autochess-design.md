# Autochess Game — Design Specification

**Date:** 2026-06-12
**Status:** Approved

---

## Overview

A simplified autochess game inspired by Dota 2 Auto Chess. Web-based (React + TypeScript + PixiJS), single-player vs 4 AI opponents initially, with multiplayer support planned for later. Simplified two-dimensional synergies (Race + Class), 7×7 hexagonal board, no item system — random gold drops instead.

---

## 1. Core Gameplay

### 1.1 Round Flow

```
LOBBY → PREPARATION (30s) → BATTLE (auto-play) → RESULT (HP update) → PREPARATION or GAME_OVER
```

- **LOBBY:** Game setup, player selects to start
- **PREPARATION:** 30-second timer. Buy units from shop, place on board, reroll, buy XP. Timer is real-time.
- **BATTLE:** Units auto-fight. No player input. Typically 10-20 seconds for combat to resolve at ~60 ticks.
- **RESULT:** HP deducted from loser based on surviving enemy units. Gold income calculated. If HP ≤ 0, player eliminated.
- **GAME_OVER:** Only one player (human or AI) remains with HP > 0.

### 1.2 Round Pairing

- 5 players total (1 human + 4 AI). Each round, players are randomly paired for 1v1 battles.
- With an odd number, one player fights a **creep round** instead of another player.
- Creep rounds: fight neutral monsters that drop random gold (1-5g) instead of items. Creeps don't have synergies and are weaker than player boards.
- A player never fights the same opponent two rounds in a row.
- The board always shows a single 1v1 matchup — the human player vs their assigned opponent (AI or creeps).

### 1.3 HP System

- All players start at 100 HP
- Losing a round: lose HP equal to (surviving enemy units on board + enemy level)
- Last player standing wins

### 1.4 Economy

- **Base income:** 5 gold per round
- **Interest:** 10% of current gold (rounded down), max 5g
- **Win streak:** +1g for 2-3 wins, +2g for 4-6, +3g for 7+
- **Loss streak:** Same as win streak
- **Random gold drops:** Creep rounds drop 1-5g randomly instead of items
- Spending: units cost 1-5g based on star quality; reroll costs 2g; XP costs 4g

### 1.5 Leveling

- Level determines how many units can be on the board
- Level 1 = 1 board slot, max level 10 = 10 slots
- XP per level scales: 2 → 2, 3 → 4, 4 → 8, 5 → 16, 6 → 24, 7 → 32, 8 → 40, 9 → 50, 10 → 60
- 1 XP gained automatically per round; buy 4 XP for 4g

---

## 2. Units

### 2.1 Unit System

- **30-40 unique units** in the initial version
- Each unit has: Race, Class, star level (1/2/3), HP, attack damage, attack speed, attack range, ability
- 3 copies of the same unit combine into next star level (1★ → 2★ → 3★)
- Star upgrade doubles base stats each level
- Some units have `jumpToBackline: true` — at battle start, leap to farthest enemy's back row (e.g., assassin-type)

### 2.2 Unit Definition Schema

```typescript
interface UnitDefinition {
  id: string;             // e.g., "orc_warrior_01"
  name: string;           // Display name
  race: Race;             // e.g., Human, Elf, Orc, Undead, Beast
  class: Class;           // e.g., Warrior, Archer, Healer, Mage, Assassin, Tank
  cost: 1 | 2 | 3 | 4 | 5;
  baseHp: number;
  baseAttack: number;
  attackSpeed: number;    // Attacks per second
  attackRange: number;    // In hex tiles (1 = melee, 2+ = ranged)
  ability?: Ability;
  jumpToBackline?: boolean;
  assetPath?: string;     // Future: sprite/image path
}
```

---

## 3. Synergies

### 3.1 Two-Dimensional Synergies

Every unit has one Race and one Class. Both provide synergy bonuses at breakpoints.

**Race Examples:**
| Race | 2 units | 4 units | 6 units |
|---|---|---|---|
| Human | +10% attack | +25% attack | +50% attack |
| Elf | +15% dodge | +30% dodge | — |
| Undead | Enemies -10 armor | -20 armor | — |
| Orc | +200 HP | +500 HP | — |
| Beast | +10% attack speed | +25% speed | +50% speed |

**Class Examples:**
| Class | 2 units | 4 units | 6 units |
|---|---|---|---|
| Warrior | +15 armor | +30 armor | — |
| Archer | +15% crit chance | +35% crit | — |
| Healer | Heal 10% HP/round | Heal 25% HP/round | — |
| Mage | +20% spell power | +50% spell power | — |
| Assassin | +10% crit damage | +30% crit damage | — |
| Tank | +10% max HP | +25% max HP | — |

### 3.2 Synergy Calculation

- Synergies are calculated from units on the board only (not bench)
- Each synergy tier is checked independently
- Synergies are recalculated whenever a unit is placed, removed, or sold

---

## 4. Board

### 4.1 Hex Grid

- 7 columns × 7 rows, flat-top hexagons
- Axial coordinates: `{q: number, r: number}`
- Total: 49 tiles. Split ~50/50 between two sides (player vs opponent)
- Each player's board half: front row (row 0-1), mid row (row 2), back row (row 3)
- Bench: 8 slots below the board, holds units not deployed

### 4.2 Adjacency

Each hex has 6 neighbors. Flat-top hex movement uses these offsets:
- Even columns: `[+1,0], [+1,-1], [0,-1], [-1,-1], [-1,0], [0,+1]`
- Odd columns: `[+1,+1], [+1,0], [0,-1], [-1,0], [-1,+1], [0,+1]`

---

## 5. Combat System

### 5.1 Battle Resolution

Battles are tick-based (~16ms per tick, ~60 ticks/sec equivalent). Each tick:

1. Each unit selects a target: nearest enemy in range. Taunt abilities override. Stealth units can't be targeted until revealed.
2. If attack is ready (cooldown elapsed), resolve hit:
   - Calculate damage: `attackDamage - target.armor + random(±10%)`
   - Generate mana on attack dealt (10 mana) and damage received (5 mana)
   - Apply critical hits, dodges based on synergy bonuses
3. At full mana, unit casts ability
4. Dead units removed, mana refunded to killer
5. Battle ends when one player's board has no units remaining, or after 30 seconds timeout (owner wins)

### 5.2 Assassin Jump Mechanic

Units with `jumpToBackline: true` leap to the farthest enemy at battle start. They target the backline enemy with the highest attack damage. This resolves before normal combat targeting begins.

---

## 6. Project Architecture

### 6.1 Monorepo Structure

```
ball/
├── packages/
│   ├── engine/          # Pure TypeScript game engine
│   ├── client/          # React + PixiJS frontend
│   └── shared/          # Shared type definitions
├── doc/                 # Documentation
├── docs/superpowers/specs/  # Design specs
└── package.json         # npm workspaces root
```

### 6.2 Engine (packages/engine)

Zero dependencies. Pure TypeScript. Contains:
- **Types:** GameState, Unit, Player, HexCoord, Synergy, Ability, AiPersona
- **Systems:** ShopSystem, EconomySystem, SynergySystem, CombatSystem, AiSystem
- **StateMachine:** Phase transitions, timer management
- **Data:** Unit definitions, synergy tables, AI configs
- **Design principle:** Immutable state updates — each system takes GameState and returns a new GameState

### 6.3 Client (packages/client)

React 18+ with TypeScript. PixiJS 8 for canvas rendering. Zustand for state management.

**Component Tree:**
```
<App>
  ├── <LobbyScreen>
  └── <GameScreen>
      ├── <TopBar>        — Round counter, phase timer, player HP list
      ├── <MainArea>      — PixiJS hex board + BenchBar
      ├── <SidePanel>     — Synergy panel, unit info, battle log
      └── <BottomBar>     — Shop, gold display, level/reroll buttons
```

**Zustand Stores:**
- `useGameStore` — Engine GameState snapshot + dispatch
- `useBoardStore` — Selected unit, hovered tile, drag state
- `useUiStore` — Active panel, tooltip visibility

### 6.4 Engine ↔ React Bridge

```
requestAnimationFrame loop:
  engine.tick(delta) → new GameState
  → Zustand setState() → React re-renders panels
  → PixiJS re-renders board from same state diff
```

No state lives in React that the engine doesn't own. React is a pure view layer.

---

## 7. PixiJS Board Rendering

### 7.1 Layer Stack

| Layer | Content |
|---|---|
| BoardLayer | Hex tiles, highlighted valid-placement tiles |
| UnitLayer | Unit sprites (circle + icon + HP bar), drag-drop targets |
| EffectLayer | Attack projectiles, damage numbers, ability VFX, death animations |
| OverlayLayer | Synergy indicators, range overlays on hover |

### 7.2 Rendering

- Each tick: diff unit positions, tween to new hex (200ms ease-out)
- Attacks: projectile sprite from attacker to target position
- Death: fade out over 300ms
- Default visual: circular avatar with class icon + HP bar. `assetPath` field supports swapping to sprite images later.

### 7.3 Tile Size

~80px per hex. Full board ~560px wide. Responsive scaling for mobile later.

---

## 8. AI System

### 8.1 Architecture

```
AiController
  ├── evaluateShop()      // Buy decisions
  ├── evaluateLevel()     // XP spending
  ├── evaluatePosition()  // Board placement
  ├── evaluateReroll()    // Shop reroll
  └── evaluateSell()      // Bench overflow management
```

### 8.2 AI Personas

Four personas bias the same heuristic engine:

| Persona | Behavior |
|---|---|
| `aggressive` | Prioritizes leveling, spends freely, front-line heavy |
| `economy` | Hoards gold for interest, slow-levels, reactive positioning |
| `balanced` | Proportional spending, default behavior |
| `synergy_hunter` | Overweights synergy completion, aggressive rerolling |

### 8.3 Decision Model

Each evaluation function scores options with weighted heuristics. AI picks the highest-scoring valid action. No machine learning — pure heuristic AI that is deterministic, testable, and tunable.

---

## 9. Testing Strategy

| Layer | Tool | Scope |
|---|---|---|
| Engine unit tests | Vitest | Every system function, edge cases |
| State machine tests | Vitest | Valid transitions, timer correctness |
| Synergy tests | Vitest | All combos, breakpoint math |
| Combat tests | Vitest | Snapshot-based deterministic outcomes per round |
| AI tests | Vitest | Each persona, each decision type, expected scores |
| React components | Vitest + RTL | Panel rendering, click handlers, shop interactions |
| Board rendering | Playwright | Visual regression for hex layout, unit placement |
| Integration | Vitest | Full multi-round game with all AI players |

Engine tests run with no browser — entire suite under 5 seconds.

---

## 10. Future Considerations

### 10.1 Multiplayer

- Engine is designed for server-authoritative use: immutable state, deterministic combat
- WebSocket layer can be added between client and engine
- Serialization: GameState can be JSON-serialized for network transfer

### 10.2 Mobile

- Engine is framework-agnostic — reusable in React Native
- Hex board scaling: tile size responsive to viewport
- UI panels: flexbox layout adapts to screen width

### 10.3 Visual Assets

- Current default: simple 2D icons/avatars
- `assetPath` field on unit definitions enables swapping to sprites without code changes

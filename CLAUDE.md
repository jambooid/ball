# ball — Auto Chess Game

## Project Overview

Monorepo with 3 packages:
- `packages/engine` — game logic: state machine, combat, economy, shop, synergies, AI
- `packages/client` — PixiJS hex board + React UI + Zustand state
- `packages/shared` — shared types

Tech: TypeScript, Vite, React 18, PixiJS v8, Zustand v5, Vitest

## Quick Commands

```bash
npm run dev          # Start Vite dev server (client)
npm test             # Run all tests
npm run build        # Build all packages
```

## Git Workflow

**每次修改都要用 git 记录。** 每完成一个独立的改动（修一个 bug、加一个功能、重构一个模块），立即提交：

```bash
git add -A
git commit -m "类型: 简要描述改动内容"
```

- 提交信息使用中文，格式：`类型: 描述`（如 `fix: 修复战斗日志显示?的问题`、`feat: 添加棋盘点击选中单位功能`）
- 每个 commit 只包含一个逻辑改动，不要攒多个改动一起提交
- 改动前先 `git status` 确认当前状态，改动后及时提交

## Automated Verification (Playwright)

**每次改动后，必须先运行验证脚本，全部通过才能 commit。**

```bash
node scripts/verify.mjs
```

脚本分 3 阶段，约 30 秒完成：

```
═══ Auto Chess Verification ═══

── Phase 1: DOM Snapshot ──       # 16 项：大厅→TopBar→商店→棋盘→Bench→侧边栏
── Phase 2: Console Errors ──     # 过滤 WebGL 噪音，检查关键错误
── Phase 3: Gameplay Flow ──      # 11 项：买棋子→选单位→放棋盘→End Turn→战斗→结算→经济

TOTAL: 28/28 passed
VERDICT: ALL CLEAR ✅
```

退出码 0 = 全部通过，退出码 1 = 有失败项。

### 验证覆盖的检查项

| 阶段 | 检查内容 |
|---|---|
| Phase 1 | 标题、Start 按钮、大厅描述、Round & phase、计时器、HP/💰、5 张玩家卡、Reroll/Buy XP/End Turn 按钮、商店卡牌、Canvas、Bench 槽位、Synergy 面板 |
| Phase 2 | 控制台错误（排除 WebGL/canvas 相关的 headless 预期错误） |
| Phase 3 | 购买棋子（金币减少）、棋子出现在 Bench（HP 显示）、选中单位显示信息面板、放置棋子到棋盘（To Bench 按钮确认）、BATTLE 阶段、RESULT 阶段、返回 PREPARATION（Round 2）、BattleLog 战斗事件、经济结算、页面无崩溃 |

### 注意事项

- Dev server 必须先启动：`npm run dev`（端口 3000）
- Headless Chromium 无 WebGL，棋盘用 Canvas 2D 回退渲染 — 这是预期行为
- Phase 名在 DOM 中会粘连连字符/数字（`PREPARATION30s`、`BATTLEBattle!`），正则匹配不要用 `\b`

## Architecture Notes

### Game State Flow
```
LOBBY → PREPARATION (30s) → BATTLE (combat ticks) → RESULT (3s) → PREPARATION → ... → GAME_OVER
```

### State Management
- **Zustand `gameStore`**: single source of truth for `GameState`
- **`useGameEngine`**: RAF loop that runs the game engine — ticks the state machine, resolves combat, applies economy
- **`boardStore`**: tracks `selectedUnitId` for unit selection/placement
- **Sync pattern**: `useGameEngine` syncs `engineRef` ← `gameStore` each frame; components write to `gameStore` directly; the RAF loop picks up changes

### Key Files
| File | Purpose |
|---|---|
| `packages/engine/src/stateMachine.ts` | Phase transitions, timers, auto-advance |
| `packages/engine/src/systems/combat.ts` | Combat tick resolution |
| `packages/engine/src/systems/economy.ts` | Gold, interest, XP, level-up |
| `packages/engine/src/systems/shop.ts` | Shop generation, buy/sell/reroll |
| `packages/client/src/engine-bridge/useGameEngine.ts` | Main game loop, state sync, placement |
| `packages/client/src/board/BoardRenderer.ts` | PixiJS hex board rendering |
| `packages/client/src/ui/ShopPanel.tsx` | Shop UI (buy, reroll, XP, End Turn) |
| `packages/client/src/ui/BattleLog.tsx` | Combat event log |
| `packages/client/src/stores/gameStore.ts` | Zustand game state store |

### Known Issues
- **PixiJS board blank on some browsers** (`BoardRenderer.ts:20`): PixiJS v8 defaults to WebGPU-first, which can hang in browsers without WebGPU support (e.g., Safari). Fixed by adding `preference: 'webgl'` — skips WebGPU probe, goes directly to WebGL.
- **BattleLog shows "?" for dead unit names** — FIXED: now stores `definitionId` in BattleEvent so names can be resolved from static unit data.

### Debugging Notes
- Canvas won't render in headless mode (no WebGL) — that's expected. UI elements render fine.
- Don't use `canvas.dispatchEvent()` — React synthetic events may not catch it. Use `page.locator('canvas').click()` with coordinates instead for canvas interactions in Playwright.
- Always `waitForTimeout` after state changes to let React re-render before reading DOM.

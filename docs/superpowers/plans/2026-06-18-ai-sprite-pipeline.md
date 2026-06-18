# AI 精灵生成管线 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 一条 `npm run gen-sprites` 命令通过 Pollinations.ai 免费接口批量生成/替换全部 32 个卡通 Q 版单位精灵图

**Architecture:** 纯 Node.js ESM 脚本 — 读 JSON prompt 模板 → 构造 Pollinations URL → HTTP GET 下载 PNG → 覆写 `assets/units/` 目录。现有 `UnitSprite.ts` 零改动。

**Tech Stack:** Node.js (built-in fetch + fs/promises), Pollinations.ai free API, ESM (.mjs)

## Global Constraints

- 零外部依赖 — 只用 Node.js built-in 模块（fetch, fs, path, url）
- ESM 脚本 (`.mjs`)，与项目 `"type": "module"` 一致
- 输出目录：`packages/client/public/assets/units/`（不动现有结构）
- 现有 `UnitSprite.ts` 不改任何代码
- Pollinations API 无 API Key，URL 参数：`width=128&height=128&model=flux&nologo=true`

---

## File Map

| Action | Path | Purpose |
|--------|------|---------|
| Create | `scripts/sprite-prompts.json` | 32 个单位 prompt + 风格前缀 |
| Create | `scripts/gen-sprites.mjs` | 生成脚本：解析参数 → 读模板 → 调 API → 写文件 |
| Modify | `package.json` | 新增 `"gen-sprites"` 脚本入口 |
| No change | `packages/client/src/board/UnitSprite.ts` | PNG 加载/缓存系统不动 |
| No change | `packages/client/public/assets/units/` | 输出目标目录，文件将被覆盖 |

---

### Task 1: Create prompt template file

**Files:**
- Create: `scripts/sprite-prompts.json`

**Interfaces:**
- Produces: `{ stylePrefix: string, units: Record<string, string> }` — 32 个 definitionId → prompt 映射

- [ ] **Step 1: Write the prompt JSON**

```json
{
  "stylePrefix": "chibi cute cartoon character, Clash Royale style, game sprite, 128x128, clean solid background, vibrant colors, full body portrait",

  "units": {
    "human_warrior": "a brave knight in shining blue plate armor, holding a longsword, blonde hair, confident smile",
    "human_archer": "a skilled ranger with a longbow, blue leather armor, keen eyes, arrow ready",
    "human_mage": "a young sorceress in flowing blue robes, casting a spell, arcane energy in hand",
    "human_healer": "a gentle cleric in white-blue robes, holding a glowing staff, warm smile, healing aura",
    "human_tank": "a sturdy paladin in heavy blue armor, tower shield, hammer, protective stance",
    "human_assassin": "a sneaky spy in dark blue cloak, twin daggers, shadowy hood, mysterious grin",

    "elf_warrior": "a graceful elf blade dancer in green leaf armor, dual curved swords, long silver hair",
    "elf_archer": "a nimble elf sniper with ornate longbow, green hooded cloak, pointy ears, sharp eyes",
    "elf_mage": "a nature druid in green robes, antler headdress, vines swirling, forest magic",
    "elf_healer": "a serene elf priestess in white-green dress, floating nature orbs, gentle healing light",
    "elf_tank": "a sturdy elf warden in bark armor, nature shield, ancient tree guardian",
    "elf_assassin": "a shadow elf in dark green cloak, curved dagger, silent step, half face visible",

    "undead_warrior": "a spooky cute death knight, dark plate armor, glowing blue eyes, cursed runesword",
    "undead_archer": "a skeleton bone archer, floating ribs, flaming arrows, grinning skull face",
    "undead_mage": "a cute floating lich, oversized purple robes, skull staff, ethereal glow",
    "undead_healer": "a ghostly necromancer healer, dark purple cloak, healing shadow energy, wispy form",
    "undead_tank": "a patchwork abomination, stitched body, big club, clumsy but lovable monster",
    "undead_assassin": "a wraith assassin, transparent purple body, scythe-like blade, floating, eerie smile",

    "orc_warrior": "a fierce cute orc berserker, red war paint, massive axe, tusked grin, muscular",
    "orc_archer": "a red orc spear thrower, tribal tattoos, multiple javelins, battle cry pose",
    "orc_mage": "a tribal orc shaman, red feather headdress, bone staff, crackling red lightning",
    "orc_healer": "a quirky orc witch doctor, red tribal mask, bubbling potion, voodoo charms",
    "orc_tank": "a massive orc warlord, red iron armor, giant spiked shield, battle scars, imposing",
    "orc_assassin": "a sneaky orc stalker, red war paint stripes, jagged dagger, crouching ready to pounce",

    "beast_warrior": "a fierce werewolf warrior, orange-brown fur, claws out, full moon behind, howling pose",
    "beast_archer": "a hawk-eyed eagle archer beastkin, orange feathers, sharp beak, bow drawn, wings spread",
    "beast_mage": "a storm caller beast shaman, orange lightning around paws, wolf-like, swirling wind",
    "beast_healer": "a gentle forest nymph, orange autumn leaves, deer antlers, healing water in cupped hands",
    "beast_tank": "a huge bear tank, brown-orange fur, honey jar on back, standing on hind legs, protective",
    "beast_assassin": "a sleek panther prowler, dark orange spots, low crouch, glowing eyes, sharp claws",

    "dragon_warrior": "an adorable baby dragon knight, red scales, tiny sword and shield, wings spread, playful",
    "phoenix_mage": "a cute phoenix chick mage, fiery orange-red feathers, tiny flame wings, sparkly eyes"
  }
}
```

Write exactly the above to `scripts/sprite-prompts.json`.

- [ ] **Step 2: Validate JSON**

```bash
node -e "import('fs').then(fs=>{const p=JSON.parse(fs.readFileSync('scripts/sprite-prompts.json','utf8'));console.log(Object.keys(p.units).length+' units, stylePrefix: '+p.stylePrefix.slice(0,40)+'...')})"
```

Expected: `32 units, stylePrefix: chibi cute cartoon character, Clash...`

- [ ] **Step 3: Commit**

```bash
git add scripts/sprite-prompts.json
git commit -m "feat: 添加单位精灵prompt模板 — 32个单位卡通Q版描述"
```

---

### Task 2: Create generation script

**Files:**
- Create: `scripts/gen-sprites.mjs`

**Interfaces:**
- Consumes: `scripts/sprite-prompts.json` — `{ stylePrefix, units }`
- Produces: PNG files written to `packages/client/public/assets/units/{id}.png`
- CLI: `node scripts/gen-sprites.mjs [race] [--dry] [--force] [--concurrency N] [--delay N]`

- [ ] **Step 1: Write the complete script**

```javascript
#!/usr/bin/env node
/**
 * gen-sprites.mjs — 一键生成全部 32 个单位精灵图
 *
 * Usage:
 *   node scripts/gen-sprites.mjs              # 全部 32 个
 *   node scripts/gen-sprites.mjs human        # 只生成 human 种族
 *   node scripts/gen-sprites.mjs --dry        # 预览 prompt，不请求
 *   node scripts/gen-sprites.mjs --force      # 强制覆盖已有文件
 *   node scripts/gen-sprites.mjs --concurrency 5 --delay 3000
 */

import { readFile, writeFile, stat } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PROMPTS_PATH = resolve(__dirname, 'sprite-prompts.json');
const OUTPUT_DIR = resolve(__dirname, '../packages/client/public/assets/units');

const VALID_RACES = ['human', 'elf', 'undead', 'orc', 'beast'];

// ── CLI arg parsing ──────────────────────────────────────

function parseArgs(rawArgs) {
  const args = { race: null, dry: false, force: false, concurrency: 3, delay: 2000 };

  for (let i = 0; i < rawArgs.length; i++) {
    const a = rawArgs[i];
    if (a === '--dry') {
      args.dry = true;
    } else if (a === '--force') {
      args.force = true;
    } else if (a === '--concurrency' && rawArgs[i + 1]) {
      args.concurrency = parseInt(rawArgs[++i], 10) || 3;
    } else if (a === '--delay' && rawArgs[i + 1]) {
      args.delay = parseInt(rawArgs[++i], 10) || 2000;
    } else if (VALID_RACES.includes(a)) {
      args.race = a;
    }
  }

  return args;
}

// ── Prompt loading & filtering ───────────────────────────

async function loadUnits(race) {
  const raw = await readFile(PROMPTS_PATH, 'utf-8');
  const data = JSON.parse(raw);
  const { stylePrefix, units } = data;

  let entries = Object.entries(units);

  if (race) {
    entries = entries.filter(([id]) => id.startsWith(race + '_'));
    if (entries.length === 0) {
      console.error(`No units found for race "${race}". Valid: ${VALID_RACES.join(', ')}`);
      process.exit(1);
    }
  }

  return { stylePrefix, entries, total: entries.length };
}

// ── URL construction ─────────────────────────────────────

function buildUrl(stylePrefix, unitPrompt) {
  const fullPrompt = `${stylePrefix}, ${unitPrompt}`;
  const encoded = encodeURIComponent(fullPrompt);
  return `https://image.pollinations.ai/prompt/${encoded}?width=128&height=128&model=flux&nologo=true`;
}

// ── Download with retry ──────────────────────────────────

async function downloadWithRetry(url, id, retries = 3) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 30000);

      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeout);

      if (!res.ok) {
        throw new Error(`HTTP ${res.status} ${res.statusText}`);
      }

      const buffer = Buffer.from(await res.arrayBuffer());
      return buffer;
    } catch (err) {
      if (attempt < retries) {
        const waitMs = attempt * 2000;
        process.stderr.write(`  ⚠ ${id} attempt ${attempt}/${retries} failed (${err.message}), retrying in ${waitMs / 1000}s...\n`);
        await sleep(waitMs);
      } else {
        throw err;
      }
    }
  }
}

// ── Sleep utility ─────────────────────────────────────────

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// ── File existence check ──────────────────────────────────

async function fileExists(filePath) {
  try {
    await stat(filePath);
    return true;
  } catch {
    return false;
  }
}

// ── Main ─────────────────────────────────────────────────

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const { stylePrefix, entries, total } = await loadUnits(args.race);

  console.log(`\n🎨 AI Sprite Generator`);
  console.log(`   Mode: ${args.dry ? 'DRY RUN (preview only)' : args.force ? 'FORCE overwrite' : 'Normal (skip existing)'}`);
  console.log(`   Units: ${total}`);
  console.log(`   Concurrency: ${args.concurrency}  |  Delay: ${args.delay}ms`);
  console.log(`   Output: ${OUTPUT_DIR}\n`);

  let generated = 0;
  let skipped = 0;
  let failed = 0;
  const failedIds = [];

  // Process in batches for concurrency control
  for (let i = 0; i < entries.length; i += args.concurrency) {
    const batch = entries.slice(i, i + args.concurrency);

    const results = await Promise.allSettled(
      batch.map(async ([id, unitPrompt], batchIdx) => {
        const globalIdx = i + batchIdx + 1;
        const outPath = resolve(OUTPUT_DIR, `${id}.png`);

        // ── Dry run ──
        if (args.dry) {
          const url = buildUrl(stylePrefix, unitPrompt);
          console.log(`[${String(globalIdx).padStart(2)}/${total}] ${id}`);
          console.log(`  Prompt: ${stylePrefix}, ${unitPrompt}`);
          console.log(`  URL: ${url}\n`);
          return { status: 'preview', id };
        }

        // ── Skip existing ──
        if (!args.force && (await fileExists(outPath))) {
          console.log(`[${String(globalIdx).padStart(2)}/${total}] ${id} ⏭ skipped (exists)`);
          return { status: 'skipped', id };
        }

        // ── Generate ──
        const url = buildUrl(stylePrefix, unitPrompt);
        const buffer = await downloadWithRetry(url, id);
        await writeFile(outPath, buffer);
        console.log(`[${String(globalIdx).padStart(2)}/${total}] ${id} ✓`);
        return { status: 'generated', id };
      })
    );

    // Tally results
    for (const r of results) {
      if (r.status === 'fulfilled') {
        const { status, id } = r.value;
        if (status === 'generated') generated++;
        else if (status === 'skipped') skipped++;
        // preview not counted
      } else {
        failed++;
        // Try to extract id from the failed promise — fall back to "unknown"
        failedIds.push('unknown');
      }
    }

    // Rate-limit delay between batches
    if (i + args.concurrency < entries.length && !args.dry) {
      await sleep(args.delay);
    }
  }

  // ── Summary ──
  console.log(`\n${'─'.repeat(40)}`);
  if (args.dry) {
    console.log(`DRY RUN complete — ${total} prompts previewed.`);
  } else {
    console.log(`${generated} generated, ${skipped} skipped, ${failed} failed (of ${total} total)`);
  }
  if (failedIds.length > 0 && failedIds.length < total) {
    console.log(`Failed IDs: ${failedIds.join(', ')}`);
  }
  console.log();

  if (!args.dry) {
    console.log('💡 Refresh browser to see new sprites (no rebuild needed).');
    console.log('   Revert with: git checkout -- packages/client/public/assets/units/\n');
  }

  process.exit(failed > 0 ? 1 : 0);
}

main().catch(err => {
  console.error('Fatal error:', err.message);
  process.exit(1);
});
```

Write exactly the above to `scripts/gen-sprites.mjs`.

- [ ] **Step 2: Verify script loads without syntax errors**

```bash
node --check scripts/gen-sprites.mjs
```

Expected: No output (exit code 0).

- [ ] **Step 3: Test --dry mode**

```bash
node scripts/gen-sprites.mjs --dry
```

Expected: Prints all 32 prompts with URLs, no files written, exit 0.

- [ ] **Step 4: Test --dry mode with race filter**

```bash
node scripts/gen-sprites.mjs human --dry
```

Expected: Prints exactly 6 prompts (human_*), no files written, exit 0.

- [ ] **Step 5: Test --help/error handling**

```bash
node scripts/gen-sprites.mjs invalid_race
```

Expected: Error message "No units found for race" and exit 1.

- [ ] **Step 6: Commit**

```bash
git add scripts/gen-sprites.mjs
git commit -m "feat: AI精灵生成脚本 — Pollinations.ai集成，支持--dry/--force/race过滤/并发控制"
```

---

### Task 3: Add npm script entry

**Files:**
- Modify: `package.json`

**Interfaces:**
- Produces: `npm run gen-sprites` → executes `node scripts/gen-sprites.mjs`

- [ ] **Step 1: Add the script entry**

In `package.json`, locate the `"scripts"` block and add one line after `"dev"`:

```json
{
  "scripts": {
    "test": "vitest run",
    "test:watch": "vitest",
    "build": "npm run build --workspaces",
    "dev": "npm run dev --workspace=packages/client",
    "gen-sprites": "node scripts/gen-sprites.mjs"
  }
}
```

The Edit: replace the entire "scripts" block:

Old:
```json
  "scripts": {
    "test": "vitest run",
    "test:watch": "vitest",
    "build": "npm run build --workspaces",
    "dev": "npm run dev --workspace=packages/client"
  },
```

New:
```json
  "scripts": {
    "test": "vitest run",
    "test:watch": "vitest",
    "build": "npm run build --workspaces",
    "dev": "npm run dev --workspace=packages/client",
    "gen-sprites": "node scripts/gen-sprites.mjs"
  },
```

- [ ] **Step 2: Verify npm script works**

```bash
npm run gen-sprites -- --dry 2>&1 | head -5
```

Expected: Shows "🎨 AI Sprite Generator" and "DRY RUN" header.

Note: `--` between `gen-sprites` and `--dry` is required for npm to pass flags through.

- [ ] **Step 3: Commit**

```bash
git add package.json
git commit -m "feat: 添加gen-sprites npm脚本入口"
```

---

### Task 4: Real API test — single race

**Files:**
- No changes (test only)
- Output: `packages/client/public/assets/units/human_*.png` (6 files overwritten)

- [ ] **Step 1: Backup existing sprites (safety net)**

```bash
cp -r packages/client/public/assets/units packages/client/public/assets/units.bak
```

- [ ] **Step 2: Run generation for one race**

```bash
npm run gen-sprites -- human --force
```

Expected: 6 files generated, "[1/6] human_warrior ✓" ... "[6/6] human_assassin ✓", summary: "6 generated, 0 skipped, 0 failed".

- [ ] **Step 3: Verify generated files**

```bash
file packages/client/public/assets/units/human_warrior.png
file packages/client/public/assets/units/human_mage.png
```

Expected: Both show "PNG image data, 128 x 128" (or close to it).

- [ ] **Step 4: Run verification suite**

```bash
node scripts/verify.mjs
```

Expected: ALL CLEAR (28/28 passed). New PNGs are loaded by existing UnitSprite system without errors.

- [ ] **Step 5: Clean up backup**

```bash
rm -rf packages/client/public/assets/units.bak
```

- [ ] **Step 6: Commit generated sprites**

```bash
git add packages/client/public/assets/units/human_*.png
git commit -m "feat: 人类种族AI精灵更新 — 卡通Q版128×128"
```

---

### Task 5: Full generation — all 32 units

**Files:**
- No changes (generation only)
- Output: all 32 PNGs in `packages/client/public/assets/units/`

- [ ] **Step 1: Run full generation**

```bash
npm run gen-sprites -- --force
```

Expected: All 32 units generated with progress, summary shows counts.

Note: This may take 1-2 minutes depending on Pollinations response time.

- [ ] **Step 2: Verify all files exist and are valid PNGs**

```bash
ls packages/client/public/assets/units/*.png | wc -l
```

Expected: 32 (or 33 if README.md dir listing miscounts — adjust accordingly).

```bash
for f in packages/client/public/assets/units/*.png; do
  file "$f" | grep -q "PNG" || echo "NOT PNG: $f"
done
```

Expected: No "NOT PNG" output.

- [ ] **Step 3: Run verification suite**

```bash
node scripts/verify.mjs
```

Expected: ALL CLEAR (28/28 passed).

- [ ] **Step 4: Commit**

```bash
git add packages/client/public/assets/units/*.png
git commit -m "feat: 全部32个单位AI精灵更新 — 卡通Q版128×128"
```

---

### Task 6: Cleanup & documentation

**Files:**
- Modify: `packages/client/public/assets/units/README.md` (update dimensions reference)

- [ ] **Step 1: Update README dimensions**

In `packages/client/public/assets/units/README.md`, line 3:

Old: `将 64×64 的 PNG 精灵图放在此目录中`

New: `将 128×128 的 PNG 精灵图放在此目录中`

- [ ] **Step 2: Commit**

```bash
git add packages/client/public/assets/units/README.md
git commit -m "docs: 更新精灵图尺寸说明 64→128"
```

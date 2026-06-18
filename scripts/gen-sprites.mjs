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
    } else if (!a.startsWith('--')) {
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
    entries = entries.filter(([id]) => id.startsWith(race + '_') || id === race);
    if (entries.length === 0) {
      console.error(`No units found for "${race}". Valid races: ${VALID_RACES.join(', ')}. Also accepts exact unit IDs.`);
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

      // Validate PNG magic bytes
      const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
      if (buffer.length < 8 || !buffer.subarray(0, 8).equals(PNG_SIGNATURE)) {
        throw new Error(`Response is not valid PNG (first bytes: ${buffer.subarray(0, 4).toString('hex')})`);
      }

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

    const results = await Promise.all(
      batch.map(async ([id, unitPrompt], batchIdx) => {
        const globalIdx = i + batchIdx + 1;
        const outPath = resolve(OUTPUT_DIR, `${id}.png`);

        try {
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
        } catch (err) {
          console.error(`[${String(globalIdx).padStart(2)}/${total}] ${id} ✗ ${err.message}`);
          return { status: 'failed', id, error: err.message };
        }
      })
    );

    // Tally results
    for (const { status, id } of results) {
      if (status === 'generated') generated++;
      else if (status === 'skipped') skipped++;
      else if (status === 'failed') { failed++; failedIds.push(id); }
      // preview not counted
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
  console.error('Fatal error:', err);
  process.exit(1);
});

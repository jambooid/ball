/**
 * UnitSprite — loads unit sprites from external PNG files.
 *
 * SPRITE FILES: place 64×64 PNGs in /public/assets/units/
 *   Naming: {definitionId}.png   (e.g. human_warrior.png, elf_archer.png)
 *
 * TIP: you can generate these PNGs using:
 *   - AI pixel-art tools (e.g. PixelArt.ai, Replicate, Pollinations)
 *   - Free asset sites (e.g. OpenGameArt.org, itch.io, CraftPix.net)
 *   - A manual pixel-art editor (Aseprite, Piskel, etc.)
 *
 * If a PNG is missing, a simple colored fallback with a class emoji is drawn.
 */

import { getUnitDefinition } from '@ball/engine';
import type { Race, Class } from '@ball/engine';

export const SPRITE_SIZE = 64;

// ── Fallback race colors ─────────────────────────────
const FALLBACK_COLORS: Record<Race, string> = {
  Human:  '#3498db',
  Elf:    '#27ae60',
  Undead: '#8e44ad',
  Orc:    '#e74c3c',
  Beast:  '#e67e22',
};

// ── Fallback class icons ─────────────────────────────
const FALLBACK_ICONS: Record<Class, string> = {
  Warrior:  '⚔️',
  Tank:     '🛡️',
  Assassin: '🗡️',
  Mage:     '🔮',
  Healer:   '💚',
  Archer:   '🏹',
};

// ── State ─────────────────────────────────────────────
// Two-level cache:
//   1. canvasCache — final rendered canvas (fast path for PixiJS Texture.from)
//   2. pendingImages  — raw Image elements (for PNG loading, async)
const canvasCache = new Map<string, HTMLCanvasElement>();
const pendingImages = new Map<string, HTMLImageElement>();
const fallbackCache = new Map<string, HTMLCanvasElement>();

/**
 * Load a PNG sprite from /assets/units/{id}.png.
 * On first call, kicks off an async load and returns null.
 * On subsequent calls after load completes, returns the canvas.
 */
function loadSpriteCanvas(definitionId: string): HTMLCanvasElement | null {
  // Already have a rendered canvas cached
  if (canvasCache.has(definitionId)) {
    return canvasCache.get(definitionId)!;
  }

  // Try to load the image
  let img = pendingImages.get(definitionId);
  if (!img) {
    img = new Image();
    img.src = `/assets/units/${definitionId}.png`;
    pendingImages.set(definitionId, img);
  }

  // If loaded, create canvas and cache it
  if (img.complete && img.naturalWidth > 0) {
    const canvas = document.createElement('canvas');
    canvas.width = SPRITE_SIZE;
    canvas.height = SPRITE_SIZE;
    const c = canvas.getContext('2d')!;
    c.drawImage(img, 0, 0, SPRITE_SIZE, SPRITE_SIZE);
    canvasCache.set(definitionId, canvas);
    return canvas;
  }

  // Still loading or failed
  return null;
}

/**
 * Generate a simple fallback sprite (colored hex + class emoji).
 */
function generateFallback(definitionId: string): HTMLCanvasElement {
  const cached = fallbackCache.get(definitionId);
  if (cached) return cached;

  const def = getUnitDefinition(definitionId);
  const race: Race = def?.race ?? 'Human';
  const cls: Class = def?.class ?? 'Warrior';
  const color = FALLBACK_COLORS[race];
  const icon = FALLBACK_ICONS[cls];

  const canvas = document.createElement('canvas');
  canvas.width = SPRITE_SIZE;
  canvas.height = SPRITE_SIZE;
  const c = canvas.getContext('2d')!;

  // ── Hexagonal background ──
  const cx = 32, cy = 33, r = 26;
  c.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i - Math.PI / 6;
    const px = cx + r * Math.cos(a);
    const py = cy + r * Math.sin(a);
    if (i === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.closePath();
  c.fillStyle = color;
  c.globalAlpha = 0.85;
  c.fill();
  c.globalAlpha = 1;
  c.strokeStyle = '#ffffff';
  c.lineWidth = 2;
  c.stroke();

  // ── Inner hex highlight ──
  const r2 = r * 0.78;
  c.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i - Math.PI / 6;
    const px = cx + r2 * Math.cos(a);
    const py = cy + r2 * Math.sin(a);
    if (i === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.closePath();
  c.strokeStyle = 'rgba(255,255,255,0.3)';
  c.lineWidth = 1;
  c.stroke();

  // ── Class icon (large centered emoji) ──
  c.font = '26px sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = '#ffffff';
  c.fillText(icon, cx, cy);

  // ── Ground shadow ──
  c.fillStyle = 'rgba(0,0,0,0.15)';
  c.beginPath();
  c.ellipse(cx, 58, 12, 3, 0, 0, Math.PI * 2);
  c.fill();

  fallbackCache.set(definitionId, canvas);
  return canvas;
}

/**
 * Get the best-available sprite for a unit.
 * Returns an HTMLCanvasElement — either the loaded PNG or a fallback hex+emoji.
 */
export function generateUnitSprite(definitionId: string): HTMLCanvasElement {
  // 1. Try PNG from /assets/units/
  const loaded = loadSpriteCanvas(definitionId);
  if (loaded) return loaded;

  // 2. Fallback: hex + emoji
  return generateFallback(definitionId);
}

/**
 * Check if a real PNG sprite (not fallback) is loaded for this unit.
 */
export function hasRealSprite(definitionId: string): boolean {
  return canvasCache.has(definitionId);
}

export function clearSpriteCache() {
  canvasCache.clear();
  fallbackCache.clear();
  pendingImages.clear();
}

// ── Export file list for reference ────────────────────
/**
 * All expected sprite filenames (definition IDs from units.ts).
 * Place 64×64 PNGs with these names in /public/assets/units/
 *
 * Human:     human_warrior human_archer human_mage human_healer human_tank human_assassin
 * Elf:       elf_warrior   elf_archer   elf_mage   elf_healer   elf_tank   elf_assassin
 * Undead:    undead_warrior undead_archer undead_mage undead_healer undead_tank undead_assassin
 * Orc:       orc_warrior   orc_archer   orc_mage   orc_healer   orc_tank   orc_assassin
 * Beast:     beast_warrior beast_archer beast_mage beast_healer beast_tank beast_assassin
 * Specials:  dragon_warrior phoenix_mage
 */
